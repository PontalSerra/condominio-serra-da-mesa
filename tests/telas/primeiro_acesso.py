"""Convite e confirmação locais. Não usa o serviço de e-mail nem o banco real."""
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from verificar import serve, ORIGIN, ROOT

MOCK = r"""
export function createClient(){
 const ok=data=>({data,error:null}),user={id:'user-1',email:'teste@example.invalid',email_confirmed_at:'2026-12-01'};
 let signed=location.hash==='#type=signup',linked=false,profile={},identity=null,ranch=null;
 return {auth:{getSession:async()=>ok({session:signed?{user}:null}),
  signUp:async payload=>{window.sent=true;return ok({session:null,user:{...user,email:payload.email,email_confirmed_at:null,identities:[{}]}})},
  signInWithPassword:async payload=>{signed=true;return ok({user,session:{user}})},signOut:async()=>ok(null)},
 from(t){return {select(){return this},eq(){return this},order(){return this},in(){return this},maybeSingle:async()=>ok(null),
 range:async()=>ok(linked&&t==='owners'?[{id:'o',name:'Teste',login_user_id:user.id,active:true}]:linked&&t==='lots'?[{id:'l',owner_id:'o',number:'1'}]:[])}},
 storage:{from(){return {upload:async()=>ok({}),remove:async()=>ok({}),createSignedUrl:async()=>ok({}),createSignedUrls:async()=>ok([])}}},
 async rpc(name,args){switch(name){
 case'pontal_redeem_invite':linked=args.p_code==='ab'.repeat(32);window.redeemed=linked;return ok({ok:linked});
 case'pontal_my_profile':return ok(profile);
 case'pontal_save_profile_full':profile={full_name:args.p_name,cpf:args.p_cpf,phone:args.p_phone,photo_path:args.p_photo,birth_date:args.p_birth_date,address:args.p_address};return ok({});
 case'pontal_identity_documents':return ok(identity);
 case'pontal_identity_combined':case'pontal_save_identity_documents':identity={front:'x',back:'y'};return ok(identity);
 case'pontal_my_ranch':return ok(ranch);
 case'pontal_save_ranch':ranch={name:'Teste'};return ok({});
 case'pontal_my_ownerships':case'pontal_my_revisions':case'pontal_council_review_list':case'pontal_month_reports':case'pontal_unidades_agua':return ok([]);
 default:return ok(null)} }}
}
"""
def handle(route):
    path = urlsplit(route.request.url).path
    if path == '/app.js':
        return route.fulfill(path=ROOT/'app.js')
    if path in ('/config.js', '/vendor/supabase.js'):
        config = "window.PONTAL_CONFIG={supabaseUrl:'https://pontal.invalid',supabaseAnonKey:'teste'}"
        return route.fulfill(content_type='application/javascript',body=MOCK if path.startswith('/vendor/') else config)
    return serve(route)

def check(browser, width, new_tab, device='desktop'):
    agents={'ios':'Mozilla/5.0 (iPhone) Version/18.0 Mobile Safari/604.1',
            'android':'Mozilla/5.0 (Linux Android 14) Chrome/130.0 Mobile',
            'embedded':'Mozilla/5.0 (Linux Android 14; wv) WhatsApp Chrome/130.0 Mobile',
            'direct':'Mozilla/5.0 (Linux Android 14) Chrome/130.0 Mobile',
            'standalone':'Mozilla/5.0 (iPhone) Mobile Safari/604.1'}
    ctx=browser.new_context(user_agent=agents.get(device),viewport={'width':width,'height':710},service_workers='block')
    if device=='standalone':
        ctx.add_init_script("Object.defineProperty(navigator,'standalone',{value:true})")
    ctx.route('**/*',handle)
    ctx.set_default_timeout(3000)
    errors=[]
    ctx.on('weberror',lambda e:errors.append(str(e.error)))
    p=ctx.new_page()
    def shot(name):
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),name
        if os.getenv('PREVIEW') and (name.startswith('Celular') or width==390):
            p.screenshot(path=Path(os.environ['PREVIEW'])/(name+'.png'))
    def advance():
        p.locator('form:visible button[type=submit]:visible').click()
    try:
        p.goto(ORIGIN+'convite.html#convite='+'ab'*32)
        assert p.locator('button:visible,a:visible').count()==1
        shot('Convite')
        p.locator('#create-invite-account').click()
        p.locator('#signup-email').wait_for()
        shot('Email')
        assert not p.locator('#signup-password').is_visible() and 'Instalar' not in p.locator('body').inner_text()
        p.fill('#signup-email','teste@example.invalid')
        advance()
        shot('Senha')
        p.fill('#signup-password','Senha de teste')
        p.fill('#signup-confirmation','Senha diferente')
        advance()
        assert not p.evaluate('!!window.sent')
        p.fill('#signup-confirmation','Senha de teste')
        advance()
        p.locator('#confirmed-email').wait_for()
        shot('Confirmacao')
        assert p.evaluate("!JSON.stringify(localStorage).includes('ab'.repeat(32)) && !JSON.stringify(localStorage).includes('Senha de teste')")
        if new_tab:
            p=ctx.new_page()
            p.goto(ORIGIN+'index.html#type=signup')
        else:
            p.click('#confirmed-email')
            shot('Retorno')
            p.fill('#return-email','outro@example.invalid')
            advance()
            assert p.locator('#return-email').is_visible()
            p.fill('#return-email','teste@example.invalid')
            advance()
            shot('Entrar')
            p.fill('#return-password','Senha de teste')
            advance()
        p.locator('#profile-name').wait_for()
        assert p.evaluate('window.redeemed')
        shot('Dados')
        assert not p.locator('#profile-address-cep').is_visible()
        p.fill('#profile-name','Marina Teste')
        p.fill('#profile-cpf','52998224725')
        p.fill('#profile-phone','61999999999')
        p.fill('#profile-birth','1980-01-01')
        advance()
        shot('Endereco')
        assert not p.locator('#profile-name').is_visible()
        for key,value in dict(cep='70000000',street='Rua Teste',number='1',district='Centro',city='Cidade').items():
            p.fill('#profile-address-'+key,value)
        p.select_option('#profile-uf','GO')
        advance()
        shot('Proprietario')
        p.select_option('[name=has_coowners]','no')
        advance()
        shot('Foto')
        icon=str(ROOT/'assets/icon-512.png')
        p.locator('#profile-gallery').set_input_files(icon)
        advance()
        p.locator('#identity-saved').wait_for()
        shot('Documento')
        p.locator('#identity-file').set_input_files([icon,icon])
        p.check('[name=both]')
        advance()
        p.locator('[name=ranch_name]').wait_for()
        shot('Rancho')
        p.fill('[name=ranch_name]','Rancho Teste')
        if device=='direct':
            p.evaluate('''() => {
                let offer=new Event('beforeinstallprompt',{cancelable:true})
                offer.prompt=async()=>{window.offered=true}
                offer.userChoice=Promise.resolve({outcome:'dismissed'})
                window.dispatchEvent(offer)
            }''')
        assert not p.locator('.phone-setup').count()
        advance()
        if device in ('desktop','standalone'):
            p.get_by_text('Cadastro concluído. Boas-vindas ao Pontal!').wait_for()
            assert not p.locator('.phone-setup').count()
        else:
            p.get_by_text('Marina, seu celular é iPhone ou Android?').wait_for()
            shot('Celular-'+device)
            p.click('[data-phone=ios]' if device=='ios' else '[data-phone=android]')
            box=p.locator('#modal-root .phone-setup')
            if device=='direct':
                p.click('#phone-install')
                assert p.evaluate('window.offered')
                box.get_by_text('três pontinhos ⋮').wait_for()
            content=box.inner_text()
            if device=='ios':
                assert 'Safari' in content and 'Chrome' not in content
            else:
                assert 'Chrome' in content and 'Safari' not in content
            if device=='embedded':
                assert box.locator('[data-action=copy]').get_attribute('data-text')==ORIGIN
            assert box.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
            shot('Celular-guia-'+device)
            box.locator('[data-action=closemodal]').click()
            assert not p.locator('.phone-setup').count()
        assert not errors,errors
        print('OK',width,new_tab,device,flush=True)
    except Exception:
        print(errors,p.locator('body').inner_text()[:550])
        raise
    finally:
        ctx.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        check(browser,390,False,'ios')
        check(browser,320,True,'android')
        check(browser,430,True,'embedded')
        check(browser,360,False,'direct')
        check(browser,375,False,'standalone')
        check(browser,1024,True)
        browser.close()
