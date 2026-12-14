from datetime import date
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from app.main import app, requests_by_user
from app.models import Preferences, Day, Itinerary, Accommodation, Activity

client = TestClient(app)
PREFS = {'destination': 'Kyoto, Japan', 'start_date': '2027-04-09', 'end_date': '2027-04-10', 'budget': 800, 'currency': 'USD', 'group_size': 2, 'style': 'Couple', 'pace': 'Relaxed', 'interests': ['Food'], 'notes': ''}


@pytest.fixture(autouse=True)
def reset(monkeypatch):
    requests_by_user.clear()
    monkeypatch.setenv('REQUIRE_AUTH', 'false')
    monkeypatch.delenv('GEMINI_API_KEY', raising=False)
    monkeypatch.delenv('GROQ_API_KEY', raising=False)


def test_invalid_date_range_and_group_size():
    for override in [{'end_date': '2027-04-01'}, {'end_date': '2027-05-01'}, {'group_size': 0}, {'budget': -1}]:
        assert client.post('/api/generate', json={**PREFS, **override}).status_code == 422


def test_auth_required_before_generation(monkeypatch):
    monkeypatch.setenv('REQUIRE_AUTH', 'true')
    assert client.post('/api/generate', json=PREFS).status_code == 401


def test_missing_key_is_not_silently_sample():
    response = client.post('/api/generate', json=PREFS)
    assert response.status_code == 503
    assert 'not connected' in response.json()['detail']


def test_rate_limit(monkeypatch):
    monkeypatch.setenv('RATE_LIMIT_PER_HOUR', '1')
    client.post('/api/generate', json=PREFS)
    assert client.post('/api/generate', json=PREFS).status_code == 429


def test_generation_contract(monkeypatch):
    from app import ai
    async def fake_generate(p):
        activity = Activity(time='09:00', title='Temple visit', description='A quiet morning', category='Culture', cost=5, location='Kyoto', transport='Walk 10 minutes')
        return Itinerary(title='Two days in Kyoto', summary='An unhurried visit', days=[Day(day=i, title='Explore', area='Higashiyama', activities=[activity]) for i in [1,2]], accommodation=Accommodation(name='Central stay', description='Near transit', nightly_cost=80), tips=['Confirm opening hours'])
    monkeypatch.setattr(ai, 'generate', fake_generate)
    response = client.post('/api/generate', json=PREFS)
    assert response.status_code == 200
    data = response.json()
    assert data['source'] == 'ai'
    assert len(data['days']) == 2
    assert data['preferences']['group_size'] == 2
    assert data['id']


def test_unordered_activities_rejected():
    activity = dict(title='Walk', description='', category='Nature', cost=0, location='Park', transport='Walk')
    with pytest.raises(ValidationError):
        Day(day=1, title='Explore', area='Center', activities=[{**activity,'time':'15:00'},{**activity,'time':'09:00'}])


def test_body_size_limit():
    assert client.post('/api/generate', content='x'*200001).status_code == 413


def test_health_does_not_expose_credentials():
    data = client.get('/api/health').json()
    assert data == {'status':'ok','ai_configured':False,'auth_required':False}


def test_generation_rejects_wrong_day_count(monkeypatch):
    from app import ai
    async def wrong_day_count(prompt, schema):
        return Itinerary(title='Incomplete plan',summary='Missing a day',days=[Day(day=1,title='Explore',area='Center',activities=[Activity(time='09:00',title='Walk',description='',category='Nature',cost=0,location='Park',transport='Walk')])],accommodation=Accommodation(name='Stay',description='',nightly_cost=80),tips=[])
    monkeypatch.setattr(ai,'structured',wrong_day_count)
    response=client.post('/api/generate',json=PREFS)
    assert response.status_code==502
    assert 'wrong number of days' in response.json()['detail']


def test_cloud_storage_requires_a_token_even_in_local_mode():
    assert client.get('/api/trips').status_code==401


def test_explicit_personalization_is_validated():
    for override in [{'vibe':'Unknown'}, {'dietary_needs':'x'*501}, {'mobility_needs':'x'*501}, {'must_sees':['']}, {'must_sees':['Place']*7}]:
        assert client.post('/api/generate',json={**PREFS,**override}).status_code==422


def test_recommendations_preserve_preferences_in_prompt(monkeypatch):
    from app import ai
    from app.models import Recommendations, Recommendation
    prompts=[]
    async def capture(prompt,schema):
        prompts.append(prompt)
        return Recommendations(ideas=[Recommendation(title='Temple walk',category='Culture',description='A step-free route suggestion',location='Kyoto',estimated_cost=5)])
    monkeypatch.setattr(ai,'structured',capture)
    response=client.post('/api/recommendations',json={**PREFS,'vibe':'Luxury','dietary_needs':'Vegetarian','mobility_needs':'Step-free access'})
    assert response.status_code==200
    assert response.json()['ideas'][0]['title']=='Temple walk'
    assert all(value in prompts[0] for value in ['Luxury','Vegetarian','Step-free access'])


def test_recommendations_require_authentication(monkeypatch):
    monkeypatch.setenv('REQUIRE_AUTH','true')
    assert client.post('/api/recommendations',json=PREFS).status_code==401


def test_provider_selection_rejects_unknown_configuration(monkeypatch):
    from app.providers import get_provider,GroqProvider
    from fastapi import HTTPException
    monkeypatch.setenv('AI_PROVIDER','groq')
    assert isinstance(get_provider(),GroqProvider)
    monkeypatch.setenv('AI_PROVIDER','unknown')
    with pytest.raises(HTTPException) as exc:
        get_provider()
    assert exc.value.status_code==503


def test_groq_provider_uses_server_key_and_structured_messages(monkeypatch):
    import asyncio,httpx,json
    from app.providers import GroqProvider
    from app.models import Recommendations
    monkeypatch.setenv('GROQ_API_KEY','test-private-key')
    def handler(request):
        assert request.headers['authorization']=='Bearer test-private-key'
        payload=json.loads(request.content)
        output_schema=payload['response_format']['json_schema']
        assert payload['response_format']['type']=='json_schema'
        assert output_schema['strict'] is True
        assert output_schema['schema']['additionalProperties'] is False
        assert output_schema['schema']['$defs']['Recommendation']['additionalProperties'] is False
        assert 'JSON schema:' in payload['messages'][0]['content']
        assert payload['messages'][1]['content']=='Trip preferences'
        return httpx.Response(200,json={'choices':[{'message':{'content':'{"ideas":[]}'}}]})
    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await GroqProvider().generate(client,'Travel expert','Trip preferences',Recommendations)
    assert asyncio.run(run())=='{"ideas":[]}'


def test_strict_schema_requires_nested_itinerary_fields():
    from app.providers import strict_schema
    schema=strict_schema(Itinerary)
    assert 'tips' in schema['required']
    for node in [schema,*schema['$defs'].values()]:
        if node.get('type')=='object':
            assert node['additionalProperties'] is False
            assert set(node['required'])==set(node['properties'])


def test_malformed_ai_response_is_retried_once(monkeypatch):
    import asyncio,json
    from app import ai
    from app.models import Recommendations
    calls=[]
    class Provider:
        async def generate(self,client,system,prompt,schema):
            calls.append(prompt)
            if len(calls)==1:return '{}'
            return json.dumps({'ideas':[{'title':'Temple walk','category':'Culture','description':'A quiet morning','location':'Kyoto','estimated_cost':5}]})
    monkeypatch.setattr(ai,'get_provider',lambda:Provider())
    result=asyncio.run(ai.structured('Vegetarian trip',Recommendations))
    assert len(result.ideas)==1 and len(calls)==2
    assert 'Vegetarian trip' in calls[1] and 'failed validation' in calls[1]


def test_ai_retry_is_bounded_and_never_returns_fake_data(monkeypatch):
    import asyncio
    from app import ai
    from app.models import Recommendations
    from fastapi import HTTPException
    calls=[]
    class Provider:
        async def generate(self,*args):
            calls.append(True)
            return '{}'
    monkeypatch.setattr(ai,'get_provider',lambda:Provider())
    with pytest.raises(HTTPException) as exc:
        asyncio.run(ai.structured('Trip',Recommendations))
    assert exc.value.status_code==502 and len(calls)==2
