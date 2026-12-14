"""Async AI provider contract. API credentials remain on the server."""
from abc import ABC, abstractmethod
import json
import os
import httpx
from fastapi import HTTPException
from pydantic import BaseModel


def strict_schema(schema: type[BaseModel]) -> dict:
    """Require every property and reject extra fields, including nested objects."""
    def visit(node):
        if isinstance(node, dict):
            if node.get('type') == 'object' and 'properties' in node:
                node['required'] = list(node['properties'])
                node['additionalProperties'] = False
            for value in node.values():
                visit(value)
        elif isinstance(node, list):
            for value in node:
                visit(value)
    result = schema.model_json_schema()
    visit(result)
    return result


class LLMProvider(ABC):
    @abstractmethod
    async def generate(self, client: httpx.AsyncClient, system: str, prompt: str, schema: type[BaseModel]) -> str:
        """Return a JSON string for the supplied schema."""


class GroqProvider(LLMProvider):
    async def generate(self, client, system, prompt, schema):
        key = os.getenv('GROQ_API_KEY')
        if not key:
            raise HTTPException(503, 'AI generation is not connected yet. Configure the backend API key.')
        model = os.getenv('GROQ_MODEL', 'openai/gpt-oss-120b')
        payload = {
                'model': model,
                'messages': [{'role':'system','content':system + '\nJSON schema: ' + json.dumps(schema.model_json_schema())}, {'role':'user','content':prompt}],
                'response_format': {'type':'json_schema','json_schema':{'name':schema.__name__, 'strict':True, 'schema':strict_schema(schema)}},
                'temperature':0.3,
                'max_completion_tokens':16000,
        }
        if model.startswith('openai/gpt-oss-'):
            payload['reasoning_effort'] = 'low'
        response = await client.post('https://api.groq.com/openai/v1/chat/completions',
            headers={'Authorization': f'Bearer {key}'}, json=payload)
        response.raise_for_status()
        choice = response.json()['choices'][0]
        if choice.get('finish_reason') == 'length':
            raise ValueError('The provider truncated the JSON response.')
        return choice['message']['content']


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
