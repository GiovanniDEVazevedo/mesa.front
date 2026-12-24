"""Browser smoke test with synthetic responses only. Start Vite on port 5182."""
from playwright.sync_api import sync_playwright
import copy, json, os
from pathlib import Path
base={'tables':[], 'accounts':[], 'orders':[], 'calls':[], 'audit':[], 'products':[{'id':'p1','name':'Filé de frango','description':'Grelhado','category':'Principais','price':3500,'available':1,'archived':0,'version':1,'icon':'menu'}], 'serverTime':1,'operationStatus':'open'}
inventory={'categories':[{'id':'grocery','name':'Mercearia'}], 'items':[{'id':'i1','name':'Arroz branco','category_id':'grocery','unit':'kg','quantity_milli':2000,'minimum_milli':3000,'value_cents':1200,'version':1}], 'presets':[], 'movements':[], 'documents':[], 'serverTime':1}
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    for width in (360,1280):
        state=copy.deepcopy(base); stock=copy.deepcopy(inventory); mutations=[]; role='admin'
        page=browser.new_page(viewport={'width':width,'height':800})
        errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
        def api(route):
            request=route.request; path=request.url.split('/api/')[-1]
            if path=='session':
                data={'status':'active','user':{'id':'test','userId':'test','email':'demo@example.invalid','name':'Admin teste','role':role,'owner':True}}
            elif path=='restaurant':
                if request.method=='POST':
                    body=request.post_data_json; mutations.append(body)
                    assert role=='admin' and body['action']=='save-product' and body['version']==state['products'][0]['version']
                    state['products'][0].update(available=int(body['available']),version=body['version']+1)
                data={**state,'result':{'id':'p1'}} if request.method=='POST' else state
            elif path=='inventory':
                if request.method=='POST':
                    body=request.post_data_json; mutations.append(body)
                    assert role=='admin' and body['action']=='out-stock'
                    stock['items'][0]['quantity_milli']-=int(body['quantity']*1000);stock['items'][0]['version']+=1
                data={**stock,'result':{'id':'i1'}} if request.method=='POST' else stock
            else: data={}
            route.fulfill(status=200,content_type='application/json',body=json.dumps(data))
        page.route('**/api/**',api)
        page.goto('http://127.0.0.1:5182/')
        if width<760:
            page.get_by_role('button',name='Mais',exact=True).click()
            page.get_by_role('navigation',name='Áreas de gestão').get_by_role('button',name='Assistente').click()
        else: page.get_by_role('navigation',name='Navegação principal').get_by_role('button',name='Assistente').click()
        page.get_by_role('button',name='O que falta').click()
        page.get_by_text('Mesa | Atenção ao estoque',exact=False).wait_for()
        assert page.get_by_role('link',name='Abrir WhatsApp').get_attribute('href').startswith('https://wa.me/?text=')
        assert not mutations
        page.locator('#assistant-command').fill('Pausar Filé de frango');page.get_by_role('button',name='Consultar assistente').click()
        page.get_by_text('Pausar Filé de frango',exact=True).last.wait_for()
        assert not mutations
        page.get_by_role('button',name='Cancelar',exact=True).click();assert not mutations
        page.locator('#assistant-command').fill('Pausar Filé de frango');page.get_by_role('button',name='Consultar assistente').click()
        page.get_by_role('button',name='Confirmar alteração').click()
        page.get_by_text('Confirmado pelo Mesa:',exact=False).wait_for()
        assert len(mutations)==1 and state['products'][0]['available']==0
        page.locator('#assistant-command').fill('Baixar 1 kg de arroz');page.get_by_role('button',name='Consultar assistente').click()
        page.get_by_role('button',name='Confirmar alteração').wait_for()
        page.screenshot(path=f'/tmp/mesa-assistente-{width}.png',full_page=True)
        page.get_by_role('button',name='Confirmar alteração').click()
        page.get_by_text('Confirmado pelo Mesa: Baixar',exact=False).wait_for()
        assert stock['items'][0]['quantity_milli']==1000 and len(mutations)==2
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), 'overflow'
        assert not errors,errors
        page.goto('http://127.0.0.1:5182/assistente')
        page.get_by_role('heading',name='Assistente do Mesa').wait_for()
        assert page.locator('link[rel=manifest]').get_attribute('href')=='/assistente.webmanifest'
        assert not page.get_by_role('navigation',name='Navegação principal').count()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        if width==360:page.screenshot(path='/tmp/mesa-assistente-celular.png',full_page=True)
        page.goto('http://127.0.0.1:5182/assistente#mesa-draft=Organizar%20estoque')
        page.get_by_text('Recebi um rascunho',exact=False).wait_for()
        assert page.locator('#assistant-command').input_value()=='Organizar estoque'
        assert '#' not in page.url
        assert len(mutations)==2

        role='waiter';page.reload()
        page.get_by_role('heading',name='Acesso administrativo').wait_for()
        assert not page.get_by_role('button',name='O que falta').count()
        page.goto('http://127.0.0.1:5182/')
        page.locator('.app-shell').wait_for()
        assert not page.get_by_role('button',name='Assistente',exact=True).count()
        print(f'PASS {width}px: alerta, prévia, cancelar, confirmar, estoque, papel e largura')
        page.close()
    browser.close()
