import json,re; from PIL import Image
L=lambda c:sum(w*((v/255/12.92) if v/255<=.03928 else ((v/255+.055)/1.055)**2.4) for w,v in zip((.2126,.7152,.0722),c))
bad=0;n=0
for s in json.load(open('test/out/contrast.json')):
    im=Image.open(s['img']).convert('RGB')
    for e in s['els']:
        px=sorted(L(p) for p in im.crop((int(e['x']),int(e['y']),int(e['x']+e['w'])+1,int(e['y']+e['h'])+1)).getdata())
        fg=L([float(v) for v in re.findall(r'[\d.]+',e['c'])[:3]]); hi,lo=px[int(len(px)*.95)],px[int(len(px)*.05)]
        r=min((max(fg,b)+.05)/(min(fg,b)+.05) for b in (hi,lo)); need=3 if e['fs']>=24 or (e['fs']>=18.66 and e['fw']>=700) else 4.5; n+=1
        if r<need: bad+=1; print(f"{s['hr']} {s['tab']:8} {r:.2f} (krav {need}) {e['t']}")
print(n,'tekster målt,',bad,'under kravet')
