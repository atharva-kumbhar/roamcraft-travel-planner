"""Publish the current Roamcraft repository using the signed-in Git account.

Credentials are read in memory from Git Credential Manager and never printed or saved.
This script creates only a new repository; it will not overwrite an existing repository.
Run from the project root after reviewing files and completing checks.
"""
import json
import os
import subprocess
import sys
import urllib.error
import urllib.request


def main():
    env = {**os.environ, 'GIT_TERMINAL_PROMPT': '0', 'GCM_INTERACTIVE': 'Never'}
    credential = subprocess.run(['git','credential','fill'], input='protocol=https\nhost=github.com\n\n', text=True, capture_output=True, env=env, check=True)
    fields = dict(line.split('=',1) for line in credential.stdout.splitlines() if '=' in line)
    token = fields.get('password')
    if not token:
        sys.exit('No signed-in GitHub credential available.')

    def api(path, method='GET', data=None):
        req = urllib.request.Request('https://api.github.com'+path, method=method, data=json.dumps(data).encode() if data is not None else None, headers={'Authorization':f'Bearer {token}','Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json','User-Agent':'Roamcraft-publisher'})
        try:
            with urllib.request.urlopen(req, timeout=30) as response:
                return json.loads(response.read() or b'{}')
        except urllib.error.HTTPError as exc:
            if exc.code == 404 and method == 'GET':
                return None
            # Do not print request headers or credentials.
            sys.exit(f'GitHub API {method} {path} failed with HTTP {exc.code}.')

    account = api('/user')['login']
    name = 'roamcraft-travel-planner'
    existing = api(f'/repos/{account}/{name}')
    if existing:
        sys.exit(f'Repository already exists: {existing["html_url"]}. Refusing to overwrite it.')
    repo = api('/user/repos','POST',{'name':name,'description':'A thoughtful travel planner — React, FastAPI, Supabase, Gemini/Groq. Personalized itineraries, shared journeys and an editorial portfolio design.','private':False,'auto_init':False,'homepage':f'https://{account}.github.io/{name}/'})
    subprocess.run(['git','remote','add','origin',repo['clone_url']],check=True,env=env)
    subprocess.run(['git','push','-u','origin','main'],check=True,env=env)
    print('Public repository:',repo['html_url'])
    pages = api(f'/repos/{account}/{name}/pages', 'POST', {'build_type':'workflow'})
    print('Portfolio demo:', pages.get('html_url',f'https://{account}.github.io/{name}/'))


if __name__ == '__main__':
    main()
