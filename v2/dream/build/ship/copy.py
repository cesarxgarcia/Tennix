# copies what the dreamy landing loads into Tennix/live/ (nothing deleted there); index.html = landing/page.html pointed at the dreamy court
import os, shutil, re, filecmp
R='/Users/cgair/Claude/Portfolio/Tennix/'; L=R+'live/'
urls=[u.split('localhost:4195',1)[1].split('?')[0].split('#')[0] for u in open('/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/ship/live-dreamy.list').read().split('\n') if 'localhost:4195' in u]
paths=set(u.lstrip('/') for u in urls if u not in ('/',))
paths|={'v2/js/paint/ballwork.js','v2/js/paint/ballfelt.js','v2/js/paint/strands.js','v2/js/ballskin.js','landing/home.html','landing/court-dreamy.html','landing/landing.js','v2/dreamy.html','v2/js/paint/dream.js'}
todo=[p for p in paths if p.endswith('.js')]
while todo:
    p=todo.pop()
    if not os.path.isfile(R+p): continue
    for m in re.findall(r"""(?:from|import)\s*\(?\s*['"](\.{1,2}/[^'"]+)['"]""",open(R+p).read()):
        q=os.path.normpath(os.path.join(os.path.dirname(p),m))
        if q not in paths and os.path.isfile(R+q): paths.add(q); todo.append(q)
new=[];chg=[];miss=[];tot=0
for p in sorted(paths):
    if p in ('landing/page.html','landing/dreamy.html','planb/index.html'): continue
    if not os.path.isfile(R+p): miss.append(p); continue
    tot+=os.path.getsize(R+p)
    if not os.path.isfile(L+p): new.append(p)
    elif not filecmp.cmp(R+p,L+p,shallow=False): chg.append(p)
    else: continue
    os.makedirs(os.path.dirname(L+p),exist_ok=True); shutil.copy2(R+p,L+p)
t=open(R+'landing/page.html').read(); assert t.count('/landing/court.html?')>=1
t=t.replace('/landing/court.html?','/landing/court-dreamy.html?'); open(L+'index.html','w').write(t)
print(len(paths),'paths',round(tot/1e6,1),'MB'); print('NEW',len(new)); [print('  ',p) for p in new if 'v2/dream/' not in p]; print('   + dream files',sum('v2/dream/' in p for p in new)); print('CHANGED',chg); print('MISSING',[m for m in miss if '.' in m and m!='favicon.ico'])
