import json, unicodedata as u, radicals_vi as r
R=dict(r.R)
SUP={'屮':['triệt','mầm non'],'巛':['xuyên','sông ngòi'],'戶':['hộ','cửa một cánh'],'毋':['vô','chớ, đừng'],'爻':['hào','hào quẻ, đan chéo'],
'爿':['tường','mảnh gỗ'],'耒':['lỗi','cái cày'],'聿':['duật','cây bút'],'臼':['cữu','cái cối'],'艸':['thảo','cỏ'],'襾':['á','che đậy'],
'見':['kiến','nhìn thấy'],'谷':['cốc','thung lũng'],'貝':['bối','vỏ sò, tiền của'],'赤':['xích','màu đỏ'],'車':['xa','xe'],'辰':['thần','thìn, thời gian'],
'辵':['sước','chợt đi chợt dừng'],'邑':['ấp','vùng đất, thành ấp (阝 bên phải)'],'長':['trường','dài, lớn'],'門':['môn','cửa hai cánh'],
'阜':['phụ','gò đất (阝 bên trái)'],'隶':['đãi','kịp, đến'],'靑':['thanh','màu xanh'],'韋':['vi','da thuộc'],'韭':['cửu','rau hẹ'],
'頁':['hiệt','đầu, trang'],'風':['phong','gió'],'飛':['phi','bay'],'馬':['mã','con ngựa'],'骨':['cốt','xương'],'髟':['tiêu','tóc dài'],
'鬥':['đấu','đánh nhau'],'鬯':['sưởng','rượu nếp'],'鬲':['cách','cái nồi ba chân'],'魚':['ngư','con cá'],'鳥':['điểu','con chim'],
'鹵':['lỗ','đất mặn'],'鹿':['lộc','con hươu'],'麥':['mạch','lúa mạch'],'黃':['hoàng','màu vàng'],'黍':['thử','lúa nếp'],'黹':['chỉ','may vá'],
'黽':['mãnh','con ếch'],'鼎':['đỉnh','cái đỉnh'],'齊':['tề','ngang bằng'],'齒':['xỉ','răng'],'龍':['long','con rồng'],'龜':['quy','con rùa'],'龠':['dược','ống sáo']}
SIMP={'戶':'户','見':'见','貝':'贝','車':'车','長':'长','門':'门','韋':'韦','頁':'页','風':'风','飛':'飞','馬':'马','魚':'鱼','鳥':'鸟','鹵':'卤',
'麥':'麦','黃':'黄','齊':'齐','齒':'齿','龍':'龙','龜':'龟','黽':'黾','靑':'青'}
VAR={'人':['亻'],'刀':['刂'],'心':['忄','⺗'],'手':['扌'],'水':['氵','氺'],'火':['灬'],'犬':['犭'],'示':['礻'],'衣':['衤'],'言':['讠'],'食':['饣','飠'],
'金':['钅'],'糸':['纟','糹'],'艸':['艹'],'辵':['辶'],'邑':['阝'],'阜':['阝'],'网':['罒','罓'],'肉':['月'],'玉':['王'],'攴':['攵'],'爪':['爫'],'老':['耂'],
'竹':['⺮'],'乙':['乚','乛'],'八':['丷'],'冫':[],'卩':['㔾'],'卜':['⺊'],'彐':['⺕'],'尢':['兀'],'己':['已','巳'],'小':['⺌'],'牛':['牜'],'羊':['⺶','𦍌'],
'足':['⻊'],'彡':[],'歹':[],'疋':['⺪'],'聿':['⺻'],'襾':['覀'],'戶':['户'],'见':[],'爿':['丬'],'冖':[],'廾':[],'屮':[],'大':[],'夊':[],'尸':[],'无':['旡'],'母':[]}
STR=[(1,6,1),(7,29,2),(30,60,3),(61,94,4),(95,117,5),(118,146,6),(147,166,7),(167,175,8),(176,186,9),(187,196,10),(197,200,11),(201,204,12),(205,208,13),(209,210,14),(211,211,15),(212,213,16),(214,214,17)]
W=json.load(open('/home/claude/luyen-noi-hsk/data/write.json'))
out=[]; formof={}
for i in range(214):
    n=i+1; k=u.normalize('NFKC',chr(0x2F00+i)); nm=R.get(k) or SUP[k]
    st=[s for a,b,s in STR if a<=n<=b][0]
    disp=SIMP.get(k,k); forms=[k]+([SIMP[k]] if k in SIMP else [])+VAR.get(k,[])
    out.append({'n':n,'r':disp,'t':k if k!=disp else '','v':[f for f in VAR.get(k,[])],'hv':nm[0],'vi':nm[1],'s':st,'ex':[],'f':forms})
    for f in forms: formof.setdefault(f,[]).append(n-1)
# chữ ví dụ: theo trường rad của write.json
for c,d in sorted(W.items(),key=lambda x:(x[1].get('lv') or 9, x[0])):
    rd=d.get('rad')
    if not rd: continue
    rd={'⺀':'冫','⺼':'肉','母':'毋','民':'氏','肀':'聿','虎':'虍','西':'襾'}.get(rd,rd)
    if rd=='阝': rd='阜' if str(d.get('comp','')).startswith('阝') else '邑'
    for idx in formof.get(rd,[])[:1]:
        if len(out[idx]['ex'])<12: out[idx]['ex'].append(c)
        out[idx].setdefault('cnt',0); out[idx]['cnt']+=1
        fc=out[idx].setdefault('_fc',{}); raw=d.get('rad'); fc[raw]=fc.get(raw,0)+1
for o in out:
    o.setdefault('cnt',0); fc=o.pop('_fc',{})
    best=max(fc,key=fc.get) if fc else o['r']
    if best not in o['f']: best=o['r']
    o['p']=best
json.dump(out,open('/home/claude/luyen-noi-hsk/data/radicals.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(out), sum(1 for o in out if o['cnt']), [ (o['r'],o['hv'],o['cnt']) for o in sorted(out,key=lambda o:-o['cnt'])[:10]])
unk=sorted({d.get('rad') for d in W.values() if d.get('rad') and d.get('rad') not in formof}); print('rad chưa gán:',unk)
