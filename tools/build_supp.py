# Ghép từ bổ sung (HSK 2.0 + HSK 3.0/2021 còn thiếu) vào hsk.json và path.json dưới dạng bài "Bổ sung" cuối mỗi cấp.
import json, unicodedata as ud, re, sys
ROOT='/home/claude/luyen-noi-hsk/data/'
H=json.load(open(ROOT+'hsk.json')); P=json.load(open(ROOT+'path.json'))
miss=json.load(open('/tmp/missing.json'))
TONE={'ā':1,'á':2,'ǎ':3,'à':4,'ē':1,'é':2,'ě':3,'è':4,'ī':1,'í':2,'ǐ':3,'ì':4,'ō':1,'ó':2,'ǒ':3,'ò':4,'ū':1,'ú':2,'ǔ':3,'ù':4,'ǖ':1,'ǘ':2,'ǚ':3,'ǜ':4}
def bare(sy): return ''.join({'ǖ':'v','ǘ':'v','ǚ':'v','ǜ':'v','ü':'v'}.get(c, ud.normalize('NFD',c)[0]) for c in sy).lower()
def tw(pys):
    out=[{'b':bare(sy),'t':[next((TONE[c] for c in sy if c in TONE),5)]} for sy in pys.split()]
    for i in range(len(out)-1):
        if out[i]['t']==[3] and out[i+1]['t'][-1]==3: out[i]['t']=[3,2]
    return out
def joinpy(pys):
    s=pys.split(); r=s[0]
    for x in s[1:]: r+=("'" if bare(x)[0] in 'aeo' else '')+x
    return r
existing={i['hz'] for L in H for les in L['lessons'] for i in les['items']}
errs=[]; bylv={}
for lv,files in [(1,['l1']),(2,['l2']),(3,['l3']),(4,['l4a','l4b'])]:
    rows=[]
    for f in files:
        for ln,line in enumerate(open(f'/home/claude/tools/vocab/{f}.txt',encoding='utf-8'),1):
            line=line.rstrip('\n')
            if not line: continue
            a=line.split('|')
            if len(a)!=6: errs.append(f'{f}:{ln} cột={len(a)}'); continue
            hz,pys,vi,ex,exp,exv=a
            nch=len([c for c in hz if c!='儿' or not pys.split()[-1].endswith('r')])
            # số âm tiết = số chữ (儿 nhập vào âm trước)
            nsy=len(pys.split()); nchar=len(hz)-(1 if hz.endswith('儿') and pys.split()[-1].endswith('r') and len(hz)>1 else 0)
            if nsy!=nchar: errs.append(f'{f}:{ln} {hz} âm tiết {nsy} ≠ chữ {nchar}')
            if hz in existing: errs.append(f'{f}:{ln} {hz} đã có trong app')
            if hz not in miss: errs.append(f'{f}:{ln} {hz} không nằm trong danh sách thiếu')
            elif miss[hz]['lv']!=lv: errs.append(f'{f}:{ln} {hz} sai cấp {miss[hz]["lv"]}')
            if hz not in ex and not (hz.endswith('儿') and hz[:-1] in ex): errs.append(f'{f}:{ln} {hz} không có trong câu ví dụ')
            if not re.search(r'[。？！?!]$',ex): errs.append(f'{f}:{ln} {hz} câu thiếu dấu kết')
            rows.append({'hz':hz,'py':joinpy(pys),'vi':vi,'em':'','ex':ex,'exp':exp,'exv':exv,'tw':tw(pys)})
    need={k for k,v in miss.items() if v['lv']==lv}; got={r['hz'] for r in rows}
    if need-got: errs.append(f'L{lv} thiếu: {"".join(sorted(need-got))}')
    dup=[r['hz'] for r in rows]; 
    if len(dup)!=len(set(dup)): errs.append(f'L{lv} trùng lặp')
    bylv[lv]=rows
if errs: print('\n'.join(errs)); sys.exit(1)
# Ghép vào dữ liệu: bài 15 từ, đánh số 1001+
SIZE=15; nid=1001
for lv,rows in bylv.items():
    G=next(L for L in H if L['lv']==lv)
    if any(l['title'].startswith('Bổ sung') for l in G['lessons']): print('đã ghép rồi'); sys.exit(1)
    chunks=[rows[i:i+SIZE] for i in range(0,len(rows),SIZE)]
    if len(chunks)>1 and len(chunks[-1])<6: chunks[-2]+=chunks.pop()
    last=max(i for i,x in enumerate(P['L']) if x['lv']==lv)
    k0=len(G['lessons'])
    newL=[]
    for j,ch in enumerate(chunks,1):
        title=f'Bổ sung {j}: {ch[0]["hz"]} … {ch[-1]["hz"]}'
        G['lessons'].append({'n':nid,'k':k0+j,'title':title,'au':None,'items':ch})
        newL.append({'n':nid,'t':title,'lv':lv,'w':[r['hz'] for r in ch],'s':1}); nid+=1
    P['L'][last+1:last+1]=newL
    print(f'HSK {lv}: +{len(rows)} từ, {len(chunks)} bài')
json.dump(H,open(ROOT+'hsk.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump(P,open(ROOT+'path.json','w'),ensure_ascii=False,separators=(',',':'))
