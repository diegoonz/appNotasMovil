# Prueba: orden por último editado, hojas de Sin fecha unidas, texto largo y deslizar para recargar (servir en :8791)
from playwright.sync_api import sync_playwright
U='http://localhost:8791/'
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,service_workers='block'); g=c.new_page()
    g.on('pageerror',lambda e:print('ERR',e))
    g.goto(U+'#agenda'); g.wait_for_timeout(1500)
    # --- Sin fecha: dos hojas -> se unen sin perder líneas, ninguna se borra
    g.evaluate("async()=>{const m=await import('/js/agenda/sinfecha.js');const a=await m.crear('uno\\ndos');await new Promise(r=>setTimeout(r,20));await m.crear('tres\\ndos')}")
    r=g.evaluate("async()=>{const m=await import('/js/agenda/sinfecha.js');const h=await m.leerHoja();const db=await import('/js/db.js');return {texto:h.texto,guardadas:(await db.listar('agenda')).filter(x=>x.tipo==='sinfecha').length}}")
    print('sin fecha unida:',r); assert 'uno' in r['texto'] and 'tres' in r['texto'] and r['guardadas']==2
    # --- Agenda: lo último editado arriba de «Para hacer»
    g.locator('.dia-tarjeta').first.click(); g.wait_for_timeout(600)
    for t in ['-primera','-segunda','-tercera']:
        g.fill('#vista-agenda textarea',t); g.click('#vista-agenda .enviar'); g.wait_for_timeout(500)
    ord_=lambda: g.evaluate("()=>[...document.querySelectorAll('.ag-sueltas .texto')].map(t=>t.textContent)")
    print('orden inicial:',ord_())
    g.locator('.ag-sueltas .fila-cuerpo',has_text='primera').click(); g.get_by_text('Editar',exact=True).click(); g.wait_for_timeout(300)
    g.fill('#vista-agenda textarea','primera (editada)'); g.wait_for_timeout(1300)
    print('tras editar la primera:',ord_())
    assert ord_()[0].startswith('primera')
    g.get_by_text('Listo',exact=True).click(); g.wait_for_timeout(300)
    # --- texto largo con saltos de línea
    g.fill('#vista-agenda textarea','-'+'Texto largo que ocupa varias líneas y no se corta '*6+'\nsegunda línea del mismo apunte'); g.click('#vista-agenda .enviar'); g.wait_for_timeout(500)
    print('bloque pegado (mantiene orden):',[t[:18] for t in ord_()])
    print('largo:',g.evaluate("()=>{const t=document.querySelector('.ag-sueltas .texto');const r=t.getBoundingClientRect();return {w:Math.round(r.width),h:Math.round(r.height),ws:getComputedStyle(t).whiteSpace,doc:document.documentElement.scrollWidth}}"))
    g.screenshot(path='/tmp/orden.png')
    # --- Notas: deslizar para recargar
    g.goto(U+'#notas'); g.wait_for_timeout(1200)
    g.evaluate("async()=>{const m=await import('/js/notas/datos.js');await m.crearNota?.('nota de prueba')}")
    print('hay zona .scroll en notas:',g.locator('#vista-notas .scroll').count())
    g.evaluate("""()=>{const z=document.querySelector('#vista-notas .scroll');const t=(ty,y)=>{const e=new Event(ty,{bubbles:true});e.touches=[{clientY:y}];z.dispatchEvent(e)};t('touchstart',200);t('touchmove',320);window.__v=document.querySelector('#vista-notas .recarga').className+'|'+document.querySelector('#vista-notas .recarga-texto').textContent;t('touchend',320)}""")
    print('indicador al tirar:',g.evaluate('window.__v')); g.wait_for_timeout(100)
    print('actualizando:',g.evaluate("document.querySelector('#vista-notas .recarga').className+'|'+document.querySelector('#vista-notas .recarga-texto').textContent"))
    g.wait_for_timeout(900)
    print('al terminar:',g.evaluate("document.querySelector('#vista-notas .recarga').className"))
    b.close()
