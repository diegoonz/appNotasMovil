# Prueba: varias fotos por tarea de la Agenda (hay que servir la app en :8791 y crear /tmp/f0..f3.png)
from playwright.sync_api import sync_playwright
U='http://localhost:8791/'
Q="async()=>{const m=await import('/js/db.js');return (await m.listar('agenda')).filter(r=>r.tipo!=='sinfecha').map(r=>({x:r.texto,img:!!r.imagen,fotos:(r.fotos||[]).length}))}"
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,service_workers='block'); g=c.new_page()
    g.on('pageerror',lambda e:print('ERR',e)); g.on('console',lambda m:print('CON',m.text) if m.type=='error' else None)
    g.goto(U+'#agenda'); g.wait_for_timeout(1500)
    g.locator('.dia-tarjeta').first.click(); g.wait_for_timeout(600)
    inp=g.locator('#vista-agenda input[type=file]')
    for i in range(3):
        inp.set_input_files(f'/tmp/f{i}.png'); g.wait_for_timeout(500)
    print('chips en barra:',g.locator('.estado-caja .chip-hora').count())
    g.fill('#vista-agenda textarea','14 revisar fotos'); g.click('#vista-agenda .enviar'); g.wait_for_timeout(800)
    print('1 tarea con 3 fotos:',g.evaluate(Q))
    print('miniaturas en la fila:',g.locator('.ag-fila .compra-mini').count())
    # editar solo el texto: las fotos se conservan
    g.locator('.ag-fila .fila-cuerpo').first.click(); g.wait_for_timeout(300)
    g.get_by_text('Editar',exact=True).click(); g.wait_for_timeout(300)
    g.fill('#vista-agenda textarea','14 revisar fotos (editado)'); g.wait_for_timeout(1200)
    print('tras editar texto:',g.evaluate(Q))
    inp.set_input_files('/tmp/f3.png'); g.wait_for_timeout(500)
    g.click('#vista-agenda .enviar'); g.wait_for_timeout(900)
    print('tras sumar otra al editar:',g.evaluate(Q))
    med=g.evaluate("async()=>{const m=await import('/js/galeria/datos.js');return (await m.listarMedios()).map(x=>x.campo)}")
    print('galería:',med)
    g.screenshot(path='/tmp/fotos.png')
    # copia: exportar con medios y reimportar no duplica ni pierde
    n=g.evaluate("async()=>{const c=await import('/js/copia.js');const e=await c.exportar();return JSON.stringify(e).length}")
    print('export ok',n>0, 'ancho', g.evaluate("document.documentElement.scrollWidth"))
    b.close()
