# Prueba: importar un JSON fusiona por uid y fecha (gana el más reciente) y no duplica ni pierde (servir en :8791)
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(service_workers='block'); g=c.new_page()
    g.on('pageerror',lambda e:print('ERR',e))
    g.goto('http://localhost:8791/#notas'); g.wait_for_timeout(1500)
    r=g.evaluate("""async()=>{
      const db=await import('/js/db.js'), cp=await import('/js/copia.js');
      const a=await db.guardar('notas',{texto:'original',fijada:false,creada:1,editada:1});
      const n=(await db.listar('notas')).find(x=>x.texto==='original');
      const antes=(await db.listar('notas')).length;
      const e=await cp.exportar();
      // 1) igual: no cambia nada
      const r1=await cp.restaurar(JSON.parse(JSON.stringify(e)));
      // 2) la copia trae una versión MÁS NUEVA de la misma nota
      const e2=JSON.parse(JSON.stringify(e)); const x=e2.almacenes.notas.find(y=>y.uid===n.uid); x.texto='editada en el portátil'; x.mod=Date.now()+100000;
      const r2=await cp.restaurar(e2);
      // 3) la copia trae una versión MÁS ANTIGUA: se queda la de aquí
      const e3=JSON.parse(JSON.stringify(e)); const y=e3.almacenes.notas.find(z=>z.uid===n.uid); y.texto='vieja'; y.mod=1;
      const r3=await cp.restaurar(e3);
      const despues=await db.listar('notas');
      return {antes,despues:despues.length,texto:despues.find(z=>z.uid===n.uid).texto,r1,r2,r3};
    }""")
    print(r)
    assert r['antes']==r['despues'] and r['texto']=='editada en el portátil' and r['r2']['actualizados']==1 and r['r3']['actualizados']==0
    print('OK: sin duplicados, gana la más reciente')
    b.close()
