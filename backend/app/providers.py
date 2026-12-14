"""Async AI provider contract. API credentials remain on the server."""
from abc import ABC, abstractmethod
import json
import os
import httpx
from fastapi import HTTPException
from pydantic import BaseModel


class LLMProvider(ABC):
    @abstractmethod
    async def generate(self, client: httpx.AsyncClient, system: str, prompt: str, schema: type[BaseModel]) -> str:
        """Return a JSON string for the supplied schema."""


class GroqProvider(LLMProvider):
    async def generate(self, client, system, prompt, schema):
        key = os.getenv('GROQ_API_KEY')
        if not key:
            raise HTTPException(503, 'AI generation is not connected yet. Configure the backend API key.')
        response = await client.post('https://api.groq.com/openai/v1/chat/completions',
            headers={'Authorization': f'Bearer {key}'}, json={
                'model': os.getenv('GROQ_MODEL', 'openai/gpt-oss-120b'),
                'messages': [{'role':'system','content':system + '\nJSON schema: ' + json.dumps(schema.model_json_schema())}, {'role':'user','content':prompt}],
                'response_format': {'type':'json_object'}, 'temperature':0.65,
            })
        response.raise_for_status()
        return response.json()['choices'][0]['message']['content']


class GeminiProvider(LLMProvider):
    async def generate(self, client, system, prompt, schema):
        key = os.getenv('GEMINI_API_KEY')
        if not key:
            raise HTTPException(503, 'AI generation is not connected yet. Configure the backend API key.')
        model = os.getenv('GEMINI_MODEL', 'gemini-2.5-flash')
        response = await client.post(f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
            headers={'x-goog-api-key':key}, json={
                'systemInstruction': {'parts':[{'text':system}]},
                'contents': [{'parts':[{'text':prompt}]}],
                'generationConfig': {'responseMimeType':'application/json','responseJsonSchema':schema.model_json_schema(),'temperature':0.65},
            })
        response.raise_for_status()
        return response.json()['candidates'][0]['content']['parts'][0]['text']


def get_provider() -> LLMProvider:
    name = os.getenv('AI_PROVIDER','groq').strip().lower()
    if name == 'groq':
        return GroqProvider()
    if name == 'gemini':
        return GeminiProvider()
    raise HTTPException(503, 'The configured AI provider is not supported.')
