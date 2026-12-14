import os
import time
from collections import defaultdict, deque
from pathlib import Path
import httpx
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from . import ai
from .models import Day, Preferences, Regeneration, Trip, Recommendations

load_dotenv(Path(__file__).resolve().parents[1] / '.env')
app = FastAPI(title='Roamcraft API', version='1.0.0')
router = APIRouter(prefix='/api')
app.add_middleware(CORSMiddleware, allow_origins=[s.strip() for s in os.getenv('ALLOWED_ORIGINS', 'http://localhost:5173,http://127.0.0.1:5173').split(',')], allow_methods=['GET', 'POST'], allow_headers=['Content-Type', 'Authorization'])
requests_by_user: dict[str, deque] = defaultdict(deque)


@app.middleware('http')
async def body_limit(request: Request, call_next):
    from fastapi.responses import JSONResponse
    # Also count streamed bytes so chunked bodies cannot bypass the limit.
    body = bytearray()
    async for chunk in request.stream():
        body.extend(chunk)
        if len(body) > 200_000:
            return JSONResponse(status_code=413, content={'detail': 'Request too large.'})
    request._body = bytes(body)
    response = await call_next(request)
    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['Cache-Control'] = 'no-store'
    return response


async def authenticated(request: Request, authorization: str | None = Header(default=None)):
    if not authorization and os.getenv('REQUIRE_AUTH', 'true').lower() == 'false':
        return request.client.host if request.client else 'local'
    if not authorization or not authorization.startswith('Bearer '):
        raise HTTPException(401, 'Sign in before generating an AI itinerary.')
    url, key = os.getenv('SUPABASE_URL'), os.getenv('SUPABASE_ANON_KEY')
    if not url or not key:
        raise HTTPException(503, 'Cloud authentication is not connected yet.')
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.get(f'{url.rstrip("/")}/auth/v1/user', headers={'apikey': key, 'Authorization': authorization})
        if response.status_code != 200:
            raise HTTPException(401, 'Your session expired. Please sign in again.')
        return response.json()['id']
    except (httpx.RequestError, KeyError):
        raise HTTPException(503, 'Authentication is temporarily unavailable.')


def rate_limit(user: str):
    now = time.monotonic()
    # In-memory limit is per process. Use a shared Redis limiter for multiple instances.
    for key in list(requests_by_user):
        while requests_by_user[key] and requests_by_user[key][0] < now - 3600:
            requests_by_user[key].popleft()
        if not requests_by_user[key]:
            del requests_by_user[key]
    queue = requests_by_user[user]
    if len(queue) >= int(os.getenv('RATE_LIMIT_PER_HOUR', '20')):
        raise HTTPException(429, 'You have reached the hourly planning limit. Please try later.')
    queue.append(now)


@router.get('/health')
def health():
    provider = os.getenv('AI_PROVIDER', 'groq')
    return {'status': 'ok', 'ai_configured': bool(os.getenv('GROQ_API_KEY' if provider == 'groq' else 'GEMINI_API_KEY')), 'auth_required': os.getenv('REQUIRE_AUTH', 'true').lower() != 'false'}


@router.post('/generate', response_model=Trip)
async def generate(preferences: Preferences, user: str = Depends(authenticated)):
    rate_limit(user)
    plan = await ai.generate(preferences)
    return Trip(**plan.model_dump(), preferences=preferences)


@router.post('/regenerate-day', response_model=Day)
async def regenerate(data: Regeneration, user: str = Depends(authenticated)):
    rate_limit(user)
    return await ai.regenerate(data)


@router.get('/photos')
async def photos(query: str = Query(min_length=2, max_length=150), user: str = Depends(authenticated)):
    rate_limit(user)
    key = os.getenv('UNSPLASH_ACCESS_KEY')
    if not key:
        raise HTTPException(503, 'Destination photo search is not configured.')
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.get('https://api.unsplash.com/search/photos', params={'query': query, 'per_page': 1, 'orientation': 'landscape'}, headers={'Authorization': f'Client-ID {key}'})
            response.raise_for_status()
        items = response.json()['results']
        if not items:
            return {'photo': None}
        p = items[0]
        return {'photo': {'url': p['urls']['regular'], 'alt': p.get('alt_description') or query, 'photographer': p['user']['name'], 'credit_url': p['user']['links']['html'] + '?utm_source=roamcraft&utm_medium=referral'}}
    except (httpx.HTTPError, KeyError):
        raise HTTPException(502, 'Destination photos are temporarily unavailable.')


async def trip_storage(request: Request, method: str, params: dict | None = None, payload: dict | None = None):
    # Forward the user's JWT: the database enforces ownership and shared membership.
    authorization = request.headers.get('Authorization', '')
    url, key = os.getenv('SUPABASE_URL'), os.getenv('SUPABASE_ANON_KEY')
    if not authorization.startswith('Bearer '):
        raise HTTPException(401, 'Sign in to use cloud storage.')
    if not url or not key:
        raise HTTPException(503, 'Cloud storage is not configured.')
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.request(method, f'{url.rstrip("/")}/rest/v1/trips', params=params, json=payload,
                headers={'apikey':key, 'Authorization':authorization, 'Prefer':'return=representation'})
        if response.status_code >= 400:
            raise HTTPException(409 if response.status_code == 409 else 403, 'The cloud operation was denied. Check access or refresh your trip.')
        return response.json()
    except httpx.RequestError:
        raise HTTPException(503, 'Cloud storage is temporarily unavailable.')


@router.get('/trips')
async def list_trips(request: Request, user: str = Depends(authenticated)):
    return await trip_storage(request, 'GET', params={'select':'id,title,data,version,updated_at', 'order':'updated_at.desc'})


@router.post('/trips', status_code=201)
async def create_trip(trip: Trip, request: Request, user: str = Depends(authenticated)):
    return await trip_storage(request, 'POST', payload={'id':str(trip.id), 'owner_id':user, 'title':trip.title, 'data':trip.model_dump(mode='json')})


@router.put('/trips/{trip_id}')
async def update_trip(trip_id: str, trip: Trip, request: Request, version: int = Query(ge=0), user: str = Depends(authenticated)):
    from uuid import UUID
    try:
        UUID(trip_id)
    except ValueError:
        raise HTTPException(422, 'Invalid trip ID.')
    if trip_id != str(trip.id):
        raise HTTPException(422, 'Trip ID does not match the URL.')
    result = await trip_storage(request, 'PATCH', params={'id':f'eq.{trip_id}', 'version':f'eq.{version}'}, payload={'title':trip.title,'data':trip.model_dump(mode='json'),'version':version+1,'updated_at':trip.updated_at.isoformat()})
    if not result:
        raise HTTPException(409, 'This trip changed or is not accessible. Refresh before saving.')
    return result


@router.delete('/trips/{trip_id}')
async def delete_trip(trip_id: str, request: Request, user: str = Depends(authenticated)):
    from uuid import UUID
    try:
        UUID(trip_id)
    except ValueError:
        raise HTTPException(422, 'Invalid trip ID.')
    result = await trip_storage(request, 'DELETE', params={'id':f'eq.{trip_id}'})
    if not result:
        raise HTTPException(404, 'Trip not found or only its owner can delete it.')
    return {'deleted':True}


@router.post('/recommendations', response_model=Recommendations)
async def recommendations(preferences: Preferences, user: str = Depends(authenticated)):
    rate_limit(user)
    return await ai.recommend(preferences)


app.include_router(router)
