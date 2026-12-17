from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(viewport=dict(width=380,height=800),has_touch=True)
 t.set_default_timeout(2500)
 t.on('pageerror',lambda e:print(e))
 t.goto('http://localhost:3000')
 t.wait_for_selector('.scene')
 t.click('.openFit')
 session=t.context.new_cdp_session(t)
 y=t.locator('.scene').bounding_box()['y']+60
 for dx,dy in [(200,0),(-200,0),(0,-130)]:
  x=80 if dx>0 else 280
  for event,xx,yy in [('touchStart',x,y),('touchMove',x+dx,y+dy),('touchEnd',0,0)]:
   session.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':[dict(x=xx,y=yy)] if xx else []})
  t.wait_for_timeout(180)
  print(t.evaluate('[d.votes,d.logs.length,d.saved.length]'))
 assert t.evaluate('d.logs.length===1&&d.saved.length===1&&Object.keys(d.votes).length===2')
 t.reload();t.wait_for_selector('.hero')
 assert t.evaluate('d.logs.length===1&&d.saved.length===1&&Object.keys(d.votes).length===2')
 print(t.evaluate("navigator.serviceWorker.register('/sw.js').then(()=>navigator.serviceWorker.ready).then(r=>r.active.state)"))
