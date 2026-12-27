"""Check the self-contained recognition deck on a small offline screen."""
from web_smoke import ROOT, OUT, sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    p=browser.new_page(viewport={'width':320,'height':568},has_touch=True,is_mobile=True)
    errors=[]
    p.on('pageerror',lambda error:errors.append(str(error)))
    p.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
    p.context.set_offline(True)
    p.goto((ROOT/'docs/cards.html').as_uri())
    p.wait_for_function('document.fonts.status==="loaded"')
    count=len(list((ROOT/'art/items').glob('*.png')))
    assert count==115
    # Each half of the same map has the same Russian label. Check the image itself.
    assert p.evaluate('new Set(cards.map(pair=>pair[1])).size')==count
    for i in range(count):
        p.wait_for_function('document.getElementById("picture").naturalWidth===245')
        assert p.locator('#label').is_hidden()
        assert p.locator('#counter').inner_text()==f'{i+1} / {count}'
        if i==0:p.screenshot(path=OUT/'first-card.png')
        p.locator('#show').tap()
        label=p.locator('#label').inner_text()
        assert label and label==p.evaluate('i=>cards[i][0]',i),label
        if i==0:p.screenshot(path=OUT/'answer.png')
        if i==4:p.locator('#skip').tap()
        elif i%9==0:p.locator('#unknown').tap()
        else:p.locator('#known').tap()
    unknown=len(range(0,count,9))
    assert p.locator('#total').inner_text()==f'Узнали {count-unknown-1} из {count-1}'
    assert len(p.locator('#unseen img').all())==unknown
    p.screenshot(path=OUT/'results.png')
    p.locator('#again').tap()
    assert p.locator('#counter').inner_text()==f'1 / {count}'
    assert not errors,errors
    print(count,'distinct images, labels, skip, summary and replay OK')
    browser.close()
