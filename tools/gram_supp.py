# -*- coding: utf-8 -*-
# Ngữ pháp cho 42 bài "Bổ sung" (1001–1042): mỗi bài 1–2 điểm rút từ chính các từ của bài. Đáp án đúng đứng đầu o; app tự xáo.
import json
def P(t,f,e,ex,v=None,m=None):
    d={"t":t,"f":f,"e":e,"ex":[x.split('|') for x in ex]}
    if v: d["v"]=v
    if m: d["m"]=m.split('|')
    return d
def Q(q,o,e): return {"q":q,"o":o.split('/'),"a":0,"e":e}
G={}
G[1001]={"p":[
 P("Số thứ tự với 第","第 + số + (lượng từ) + danh từ","Thêm 第 trước số đếm để thành số thứ tự: thứ nhất, thứ hai… Sau 第 + số thường có lượng từ.",
  ["这是我第二次来北京。|Zhè shì wǒ dì èr cì lái Běijīng.|Đây là lần thứ hai tôi đến Bắc Kinh.","第一课很容易。|Dì yī kè hěn róngyì.|Bài thứ nhất rất dễ."],"Giống \"thứ\" trong \"lần thứ hai\".","我二次来北京。|我第二次来北京。"),
 P("Phương vị từ 边: 东边、北边…","Nơi chốn + 东边/西边/南边/北边 ／ 在 + nơi chốn + 北边","Ghép 东/西/南/北 với 边 để chỉ phía. Dùng sau 在 hoặc sau danh từ chỉ nơi: 学校北边 = phía bắc trường.",
  ["火车站在学校北边。|Huǒchēzhàn zài xuéxiào běibiān.|Ga tàu ở phía bắc trường học.","北京在中国北边。|Běijīng zài Zhōngguó běibiān.|Bắc Kinh ở phía bắc Trung Quốc."],"Trật tự ngược tiếng Việt: \"phía bắc trường\" → 学校北边.","在北边学校。|在学校北边。")],
 "q":[Q("这是我＿＿三次来中国。","第/次/个/是","第 + số = số thứ tự."),Q("银行在学校＿＿。","北边/北/边北/北里","Nơi chốn + 北边."),Q("我们＿＿吃饭吧。","一起去/去一起/一起/起去","一起 đứng trước động từ."),Q("这个房间＿＿，只有十平方米。","不大/大不/没大/不多","不 + tính từ.")]}
G[1002]={"p":[
 P("Bổ ngữ kết quả 上, 住, 到","V + 上 (khép lại, gắn vào) / 住 (giữ chặt) / 到 (đạt tới)","Đặt sau động từ để nói kết quả: 关上 đóng lại, 记住 nhớ chắc, 回到 về đến. Phủ định dùng 没.",
  ["请关上门。|Qǐng guānshang mén.|Làm ơn đóng cửa lại.","你记住了吗？|Nǐ jìzhu le ma?|Bạn nhớ chưa?","我七点回到家。|Wǒ qī diǎn huídào jiā.|Bảy giờ tôi về đến nhà."],"Như \"đóng lại\", \"nhớ kỹ\", \"về đến\".","我不记住。|我没记住。"),
 P("Phương vị: 里/后边/东边 sau danh từ","Danh từ + 里 / 后边 / 东边","Danh từ chỉ vật muốn thành nơi chốn thì thêm phương vị từ: 家里, 房间里, 学校后边.",
  ["家里没有人。|Jiāli méiyǒu rén.|Ở nhà không có ai.","商店在银行后边。|Shāngdiàn zài yínháng hòubian.|Cửa hàng ở sau ngân hàng."],None,"书在桌子。|书在桌子上。")],
 "q":[Q("请把窗户关＿＿。","上/到/住/开","关上 = đóng lại."),Q("这个字你记＿＿了吗？","住/上/开/见","记住 = nhớ chắc."),Q("我晚上八点回＿＿家。","到/上/住/见","回到 + nơi chốn."),Q("书在＿＿。","书包里/里书包/书包/在书包","Danh từ + 里 thành nơi chốn.")]}
G[1003]={"p":[
 P("没 và 不","没 + V (chưa/không xảy ra trong quá khứ; phủ định 有) ／ 不 + V (không muốn, thói quen, tương lai)","没 phủ định việc đã xảy ra hoặc phủ định 有. 不 phủ định ý muốn, thói quen, hiện tại và tương lai.",
  ["我昨天没去公司。|Wǒ zuótiān méi qù gōngsī.|Hôm qua tôi không đi làm.","我不喝咖啡。|Wǒ bù hē kāfēi.|Tôi không uống cà phê.","我没有钱包。|Wǒ méiyǒu qiánbāo.|Tôi không có ví."],"没 ≈ \"chưa / đã không\", 不 ≈ \"không (muốn/thường)\".","我不有钱。|我没有钱。"),
 P("Bổ ngữ kết quả 到 với 看/听/找","看到 / 听到 / 找到 / 来到","到 cho biết hành động đạt kết quả: nhìn thấy được, nghe thấy được, tìm thấy được.",
  ["我看到他了。|Wǒ kàndào tā le.|Tôi thấy anh ấy rồi.","我找到钱包了。|Wǒ zhǎodào qiánbāo le.|Tôi tìm thấy ví rồi."],"看 = nhìn; 看到 = nhìn thấy.")],
 "q":[Q("我昨天＿＿去上班。","没/不/别/没有了","Việc trong quá khứ dùng 没."),Q("我＿＿喜欢喝茶。","不/没/别/没有","Sở thích dùng 不."),Q("你的钱包我找＿＿了。","到/上/住/见了","找到 = tìm thấy."),Q("——对不起！——＿＿。","没什么/没有/不是/不客","Đáp lại xin lỗi: 没什么 / 没事儿.")]}
G[1004]={"p":[
 P("Câu hỏi 是不是","是不是 + V/Adj？ ／ S + V, 是不是？","Hỏi xác nhận điều mình đoán. Có thể đặt trước vị ngữ hoặc cuối câu.",
  ["你是不是很累？|Nǐ shì bu shì hěn lèi?|Có phải bạn mệt lắm không?","他明天来，是不是？|Tā míngtiān lái, shì bu shì?|Ngày mai anh ấy đến, đúng không?"],"Giống \"có phải… không\", \"đúng không\".","你是不是累吗？|你是不是累？"),
 P("V + 一下(儿): làm thử, làm một chút","V + 一下(儿)","Làm nhẹ câu yêu cầu, hoặc diễn tả hành động ngắn.",
  ["你看一下儿。|Nǐ kàn yíxiàr.|Bạn xem thử một chút.","请等一下。|Qǐng děng yíxià.|Xin đợi một chút."],None,"一下看。|看一下。")],
 "q":[Q("你＿＿不舒服？","是不是/是吗/不是吗/是没是","是不是 + Adj."),Q("你是不是很忙＿＿","？/吗？/呢？/吧吗？","是不是 đã là câu hỏi, không thêm 吗."),Q("请你等＿＿。","一下/一次/一点/下一","V + 一下."),Q("我在前边＿＿。","下车/车下/下边车/车上","下车 = xuống xe.")]}
G[1005]={"p":[
 P("有时候…有时候…","有时候 + A，有时候 + B","Đôi khi làm A, đôi khi làm B. 有时候 thường đứng đầu câu hoặc sau chủ ngữ.",
  ["我有时候在家吃饭，有时候在外面吃。|Wǒ yǒushíhou zài jiā chīfàn, yǒushíhou zài wàimiàn chī.|Tôi lúc ăn ở nhà, lúc ăn ở ngoài.","有时候我坐车，有时候我骑车。|Yǒushíhou wǒ zuò chē, yǒushíhou wǒ qí chē.|Có lúc tôi đi xe buýt, có lúc tôi đạp xe."],"Giống \"lúc thì… lúc thì…\".")],
 "q":[Q("我＿＿在家，有时候在公司。","有时候/时候/有时间/什么时候","有时候… 有时候…"),Q("你说的是＿＿吗？","真的/真/的真/真是","是 + 真的 + 吗？"),Q("请＿＿。","坐下/下坐/坐上/坐到","坐下 = ngồi xuống."),Q("我找＿＿我的手机了。","到/住/上/开","找到 = tìm thấy.")]}
G[1006]={"p":[
 P("比如说: nêu ví dụ","…，比如说 + ví dụ","Dùng sau một nhận xét chung để đưa ví dụ cụ thể.",
  ["我喜欢运动，比如说跑步、游泳。|Wǒ xǐhuan yùndòng, bǐrú shuō pǎobù, yóuyǒng.|Tôi thích thể thao, ví dụ như chạy bộ, bơi."],None),
 P("不太 / 不一定","不太 + Adj (không… lắm) ／ 不一定 + V (chưa chắc)","不太 làm nhẹ ý phủ định; 不一定 diễn tả khả năng không chắc chắn.",
  ["今天不太冷。|Jīntiān bú tài lěng.|Hôm nay không lạnh lắm.","他不一定来。|Tā bù yídìng lái.|Anh ấy chưa chắc đến."],"不太 ≈ \"không… lắm\"; 不一定 ≈ \"chưa chắc\".","今天太不冷。|今天不太冷。")],
 "q":[Q("这个菜＿＿好吃。","不太/太不/没太/不很太","不太 + Adj."),Q("明天他＿＿来，你别等了。","不一定/一定不/不定一/没一定","不一定 = chưa chắc."),Q("我喜欢水果，＿＿苹果、香蕉。","比如说/比较/比如果/好像","比如说 nêu ví dụ."),Q("＿＿同学都来了，只有两个没来。","大部分/大部/部分大/大多","大部分 = phần lớn.")]}
G[1007]={"p":[
 P("多久: hỏi khoảng thời gian","V + 了 + 多久(了)？","Hỏi một việc kéo dài bao lâu. Câu trả lời đặt khoảng thời gian sau động từ.",
  ["你学汉语多久了？|Nǐ xué Hànyǔ duō jiǔ le?|Bạn học tiếng Trung bao lâu rồi?","我学了半年了。|Wǒ xué le bàn nián le.|Tôi học được nửa năm rồi."],"多久 ≈ \"bao lâu\".","你多久学汉语？|你学汉语多久了？"),
 P("Bổ ngữ xu hướng 下 / 出","放下 (đặt xuống), 得出 (rút ra)","下 chỉ hướng xuống; 出 chỉ từ trong ra ngoài, hoặc tạo ra kết quả.",
  ["请把包放下。|Qǐng bǎ bāo fàngxia.|Hãy đặt túi xuống.","我们得出了结论。|Wǒmen déchū le jiélùn.|Chúng tôi đã rút ra kết luận."],None)],
 "q":[Q("你等了＿＿了？","多久/多少/几/怎么","多久 hỏi khoảng thời gian."),Q("请把手机放＿＿。","下/出/上去/开","放下 = đặt xuống."),Q("这是我＿＿次坐飞机。","第一/一第/第/一次","第一 = thứ nhất."),Q("＿＿，请给我菜单。","服务员/服务/员工/老师","Gọi nhân viên phục vụ.")]}
G[1008]={"p":[
 P("就要…了: sắp…","就要 + V/Adj + 了","Diễn tả việc sắp xảy ra rất gần. Có thể thay bằng 快要…了. Có mốc thời gian cụ thể thì dùng 就要, không dùng 快要.",
  ["火车就要开了。|Huǒchē jiùyào kāi le.|Tàu sắp chạy rồi.","明天就要考试了。|Míngtiān jiùyào kǎoshì le.|Ngày mai là thi rồi."],"Giống \"sắp… rồi\".","火车就要开。|火车就要开了。"),
 P("见过 / 见到: kinh nghiệm và kết quả","V + 过 (đã từng) ／ V + 到 (đạt được)","过 nói kinh nghiệm đã từng; 到 nói kết quả đạt được.",
  ["我见过他。|Wǒ jiànguo tā.|Tôi từng gặp anh ấy.","很高兴见到你。|Hěn gāoxìng jiàndào nǐ.|Rất vui được gặp bạn."],None)],
 "q":[Q("快点儿，电影＿＿开始了！","就要/就/要就/快","就要…了 = sắp…"),Q("明天＿＿放假了。","就要/快要要/就快/要快","Có mốc thời gian → 就要…了."),Q("我以前＿＿这个人。","见过/见到过了/过见/见了过","V + 过 = đã từng."),Q("请把报告交＿＿我。","给/到/上/住","交给 + người.")]}
G[1009]={"p":[
 P("那时候 / 那会儿: lúc đó","那时候(那会儿) + câu","Chỉ một thời điểm trong quá khứ (hoặc tương lai) đã nhắc tới. Đặt đầu câu hoặc sau chủ ngữ.",
  ["那时候我们还是学生。|Nà shíhou wǒmen hái shì xuésheng.|Lúc đó chúng tôi vẫn là sinh viên."],"Giống \"hồi đó\", \"lúc ấy\".") ,
 P("Bổ ngữ 到 với 拿/碰","拿到 (lấy được), 碰到 (tình cờ gặp)","到 cho biết hành động đạt kết quả.",
  ["我拿到签证了。|Wǒ nádào qiānzhèng le.|Tôi nhận được visa rồi.","我在路上碰到老师了。|Wǒ zài lù shang pèngdào lǎoshī le.|Tôi gặp thầy giáo trên đường."],None)],
 "q":[Q("＿＿，我才十岁。","那时候/这时候/时候/那时间","那时候 = lúc đó."),Q("他从包里拿＿＿一本书。","出/到/上/下来了","拿出 = lấy ra."),Q("我在超市碰＿＿了老朋友。","到/见了/上/住","碰到 = tình cờ gặp."),Q("周末我们去＿＿吧。","爬山/山爬/爬上/上山爬","爬山 = leo núi.")]}
G[1010]={"p":[
 P("什么样的 + danh từ","什么样的 + N？","Hỏi về kiểu loại, tính chất của người hay vật.",
  ["你喜欢什么样的工作？|Nǐ xǐhuan shénmeyàng de gōngzuò?|Bạn thích công việc như thế nào?"],"Giống \"… như thế nào\".","你喜欢什么样工作？|你喜欢什么样的工作？"),
 P("送给 / 送到","送给 + người ／ 送到 + nơi","给 dẫn người nhận; 到 dẫn nơi đến.",
  ["这是我送给你的礼物。|Zhè shì wǒ sòng gěi nǐ de lǐwù.|Đây là quà tôi tặng bạn.","东西已经送到公司了。|Dōngxi yǐjīng sòngdào gōngsī le.|Đồ đã giao đến công ty."],None)],
 "q":[Q("你喜欢＿＿的电影？","什么样/什么/怎么/哪","什么样的 + N."),Q("这本书我想送＿＿妈妈。","给/到/上/住","送给 + người."),Q("请把文件送＿＿办公室。","到/给/上/在","送到 + nơi."),Q("＿＿都很喜欢他。","人们/人家们/人/们人","人们 = mọi người.")]}
G[1011]={"p":[
 P("想到 / 想起","没想到… (không ngờ) ／ 想起(来) (nhớ ra)","想到 = nghĩ tới, ngờ tới; thường dùng 没想到. 想起 = nhớ lại điều đã quên.",
  ["我没想到他会来。|Wǒ méi xiǎngdào tā huì lái.|Tôi không ngờ anh ấy sẽ đến.","我想起来了！|Wǒ xiǎng qǐlai le!|Tôi nhớ ra rồi!"],None,"我想到起来了。|我想起来了。")],
 "q":[Q("我想＿＿来了，他叫小王。","起/到/上/出","想起来 = nhớ ra."),Q("真没想＿＿你也在这儿。","到/起/出/上","没想到 = không ngờ."),Q("图书馆里请＿＿说话。","小声/大声/小/声小","小声 = nói nhỏ."),Q("＿＿人已经走了。","一部分/一点/一些部分/部分一","一部分 = một phần.")]}
G[1012]={"p":[
 P("越来越 + tính từ","S + 越来越 + Adj/động từ tâm lý + 了","Mức độ tăng dần theo thời gian. Không thêm 很/非常 trước tính từ.",
  ["天气越来越冷了。|Tiānqì yuè lái yuè lěng le.|Trời càng ngày càng lạnh.","我越来越喜欢汉语了。|Wǒ yuè lái yuè xǐhuan Hànyǔ le.|Tôi càng ngày càng thích tiếng Trung."],"Giống \"càng ngày càng\".","天气越来越很冷。|天气越来越冷了。"),
 P("有一点儿 + Adj và Adj + 一点儿","有一点儿 + Adj (hơi…, thường không hài lòng) ／ Adj + 一点儿 (so sánh: hơn một chút)","有一点儿 đứng trước tính từ, mang ý chê nhẹ. 一点儿 đứng sau tính từ để so sánh hoặc đề nghị.",
  ["今天有一点儿冷。|Jīntiān yǒu yìdiǎnr lěng.|Hôm nay hơi lạnh.","请说慢一点儿。|Qǐng shuō màn yìdiǎnr.|Xin nói chậm một chút."],None,"今天一点儿冷。|今天有一点儿冷。")],
 "q":[Q("他的汉语＿＿好了。","越来越/越越/越来/来越来","越来越 + Adj."),Q("这件衣服＿＿贵。","有一点儿/一点儿/点儿有/一些点","Chê nhẹ: 有一点儿 + Adj."),Q("请你说慢＿＿。","一点儿/有一点儿/点一/有点","Adj + 一点儿."),Q("你明天＿＿吗？","有空儿/空儿有/有空间/没空有","有空儿 = rảnh.")]}
G[1013]={"p":[
 P("Bổ ngữ xu hướng 进 / 过 / 开 / 出","走进 (bước vào), 走过 (đi qua), 走开 (tránh ra), 找出 (tìm ra)","Bổ ngữ sau động từ chỉ hướng hoặc kết quả của chuyển động.",
  ["他走进了教室。|Tā zǒujìn le jiàoshì.|Anh ấy bước vào lớp.","我们走过一座桥。|Wǒmen zǒuguò yí zuò qiáo.|Chúng tôi đi qua một cây cầu.","请你走开。|Qǐng nǐ zǒukāi.|Xin bạn tránh ra."],None),
 P("正是: chính là","S + 正是 + N","Nhấn mạnh sự trùng khớp đúng như nói.",
  ["这正是我想要的。|Zhè zhèng shì wǒ xiǎng yào de.|Đây chính là thứ tôi muốn."],None)],
 "q":[Q("他推开门走＿＿房间。","进/开/出来/过来","走进 + nơi."),Q("我们一定要找＿＿问题。","出/进/过/开","找出 = tìm ra."),Q("你放心，我一定做＿＿。","到/出/开/进","做到 = làm được."),Q("＿＿，电话响了。","这时/那里/这儿/这些","这时 = lúc này.")]}
G[1014]={"p":[
 P("Lượng từ 块 / 棵 cho vật cụ thể","一块布 / 一棵白菜","布 dùng 块 (mảnh); rau dạng cây (白菜) và cây cối dùng 棵.",
  ["这块布很软。|Zhè kuài bù hěn ruǎn.|Mảnh vải này rất mềm.","妈妈买了一棵白菜。|Māma mǎi le yì kē báicài.|Mẹ mua một cây cải thảo."],None),
 P("才能 (danh từ) và 才 + 能 (phó từ + động từ)","有才能 (có tài) ／ …才能 + V (mới có thể)","才能 là danh từ \"tài năng\"; còn trong câu điều kiện, 才 + 能 nghĩa là \"mới có thể\".",
  ["她很有才能。|Tā hěn yǒu cáinéng.|Cô ấy rất có tài.","多练习才能说好汉语。|Duō liànxí cái néng shuō hǎo Hànyǔ.|Luyện nhiều mới nói tốt tiếng Trung được."],None)],
 "q":[Q("他们昨天＿＿了，现在不说话。","吵架/架吵/吵/打架吵","吵架 = cãi nhau."),Q("只有多练习＿＿学好。","才能/就能/才会能/能才","…才能 = mới có thể."),Q("我们有了一个＿＿的计划。","初步/初一/开始/一初","初步 = sơ bộ."),Q("这件＿＿多少钱？","衬衣/衣衬/衬/衣服件","件 + 衬衣.")]}
G[1015]={"p":[
 P("传来 / 带领: động từ + 来 / 领","外面传来 + âm thanh ／ 带领 + người + V","传来 = từ xa vọng đến; 带领 = dẫn dắt ai làm gì.",
  ["外面传来了音乐声。|Wàimiàn chuánlái le yīnyuè shēng.|Bên ngoài vọng vào tiếng nhạc.","他带领我们参观工厂。|Tā dàilǐng wǒmen cānguān gōngchǎng.|Anh ấy dẫn chúng tôi tham quan nhà máy."],None),
 P("当初: lúc đầu (so với hiện tại)","当初 + quá khứ, 现在 + hiện tại","Nhắc lại thời điểm ban đầu để so sánh với bây giờ.",
  ["当初我不想学汉语，现在很喜欢。|Dāngchū wǒ bù xiǎng xué Hànyǔ, xiànzài hěn xǐhuan.|Lúc đầu tôi không muốn học tiếng Trung, giờ rất thích."],None)],
 "q":[Q("＿＿我不同意，现在我同意了。","当初/最初的/初当/当时候","当初 = lúc đầu."),Q("外面＿＿了孩子的笑声。","传来/来传/传到/送来","传来 = vọng đến."),Q("请给我发＿＿。","电子邮件/电子/邮电/邮件电子","电子邮件 = email."),Q("我们＿＿讨论吧。","分组/组分/分开组/分成","分组 = chia nhóm.")]}
G[1016]={"p":[
 P("干吗: làm gì / sao lại (khẩu ngữ)","S + 干吗 + V？ ／ 你干吗？","Hỏi mục đích hoặc trách nhẹ \"sao lại…\". Mang sắc thái thân mật, không dùng trong văn bản trang trọng.",
  ["你干吗不早说？|Nǐ gànmá bù zǎo shuō?|Sao bạn không nói sớm?","你去那儿干吗？|Nǐ qù nàr gànmá?|Bạn đến đó làm gì?"],None),
 P("共有: tổng cộng có","S + 共有 + số lượng","Dùng khi tổng kết số lượng, trang trọng hơn 一共有.",
  ["我们班共有三十个学生。|Wǒmen bān gòng yǒu sānshí ge xuésheng.|Lớp chúng tôi có tổng cộng 30 học sinh."],None)],
 "q":[Q("你＿＿不告诉我？","干吗/怎么样/干什么样/吗干","干吗 = sao lại."),Q("我们公司＿＿两百个员工。","共有/有共/共同/都有","共有 = tổng cộng có."),Q("我八点前一定＿＿。","赶到/到赶/赶上来/赶","赶到 = đến kịp."),Q("成绩已经＿＿了。","公开/开公/公共/打开","公开 = công khai.")]}
G[1017]={"p":[
 P("Tính từ + 极了: cực kỳ","Adj + 极了","Nhấn mạnh mức độ rất cao, đứng sau tính từ. Thường dùng trong khẩu ngữ, không thêm 很.",
  ["这个菜好吃极了。|Zhège cài hǎochī jí le.|Món này ngon cực.","今天热极了。|Jīntiān rè jí le.|Hôm nay nóng kinh khủng."],"Giống \"… cực\", \"… hết sức\" đặt sau.","很好吃极了。|好吃极了。"),
 P("看起来: trông có vẻ","S + 看起来 + Adj/câu","Nêu nhận xét dựa trên vẻ bề ngoài.",
  ["你看起来很累。|Nǐ kàn qǐlai hěn lèi.|Trông bạn có vẻ mệt."],None)],
 "q":[Q("这儿的风景美＿＿。","极了/很/极/非常","Adj + 极了."),Q("他＿＿很年轻。","看起来/看来起/起来看/看上","看起来 = trông có vẻ."),Q("工作有什么＿＿？","进展/进步了/展进/发展了","进展 = tiến triển."),Q("我＿＿反对这个计划。","坚决/坚持/决坚/坚定的","坚决 + 反对.")]}
G[1018]={"p":[
 P("一方面…另一方面…","一方面 + A，另一方面 + B","Trình bày hai mặt hoặc hai lý do của một vấn đề.",
  ["一方面要工作，另一方面要照顾家。|Yì fāngmiàn yào gōngzuò, lìng yì fāngmiàn yào zhàogù jiā.|Một mặt phải làm việc, mặt khác phải chăm lo gia đình."],"Giống \"một mặt… mặt khác…\"."),
 P("慢慢 + V: từ từ","慢慢(地) + V","Tính từ lặp lại làm trạng ngữ, nghĩa là \"từ từ, chầm chậm\".",
  ["别着急，慢慢说。|Bié zháojí, mànmàn shuō.|Đừng vội, nói từ từ."],None)],
 "q":[Q("一方面价格便宜，＿＿质量也好。","另一方面/一方面/方面另/另方面一","一方面…另一方面…"),Q("别急，＿＿吃。","慢慢/慢/很慢/慢一点","慢慢 + V."),Q("哭也＿＿。","没用/不用/没有用的/用没","没用 = vô ích."),Q("我的成绩＿＿了，要努力。","落后/后落/下落/落下了","落后 = tụt lại.")]}
G[1019]={"p":[
 P("能不能: hỏi khả năng / nhờ vả","S + 能不能 + V？","Dạng hỏi chính phản của 能, dùng để nhờ vả lịch sự hoặc hỏi khả năng. Không thêm 吗.",
  ["你能不能帮我一下？|Nǐ néng bu néng bāng wǒ yíxià?|Bạn có thể giúp tôi một chút không?"],None,"你能不能帮我吗？|你能不能帮我？"),
 P("认出: nhận ra (bổ ngữ 出)","认出 + người/vật","出 chỉ kết quả nhận biết được.",
  ["我一眼就认出了他。|Wǒ yì yǎn jiù rènchū le tā.|Tôi nhận ra anh ấy ngay."],None)],
 "q":[Q("你＿＿早点儿来？","能不能/能吗/不能能/能没能","能不能 + V？"),Q("这么多年了，我还是认＿＿了她。","出/到/上/开","认出 = nhận ra."),Q("中午我吃了一碗＿＿。","面条/面包/条面/米面","碗 + 面条."),Q("这张票的＿＿是一百块。","票价/价票/价钱票/价格票","票价 = giá vé.")]}
G[1020]={"p":[
 P("事实上: trên thực tế","事实上，+ câu","Đưa ra sự thật, thường trái với điều người ta nghĩ.",
  ["大家以为他不会来，事实上他早就到了。|Dàjiā yǐwéi tā bú huì lái, shìshí shang tā zǎo jiù dào le.|Mọi người tưởng anh ấy không đến, thực ra anh ấy đến từ sớm."],None),
 P("属 + con giáp","S + 属 + 鼠/牛/虎…","Nói tuổi theo con giáp. Hỏi: 你属什么？",
  ["我属马。|Wǒ shǔ mǎ.|Tôi tuổi Ngọ."])],
 "q":[Q("＿＿，这个问题不难。","事实上/事实/实际是/上事实","事实上 = trên thực tế."),Q("你＿＿什么？——我属龙。","属/是/有/叫","属 + con giáp."),Q("两家公司正在＿＿。","谈判/谈话判/判谈/说判","谈判 = đàm phán."),Q("大家要＿＿起来。","团结/团体/结团/合团","团结 = đoàn kết.")]}
G[1021]={"p":[
 P("有的是: có thừa, thiếu gì","S + 有的是 ／ 有的是 + N","Nói thứ gì đó rất nhiều, không cần lo.",
  ["时间有的是，别着急。|Shíjiān yǒudeshì, bié zháojí.|Thời gian còn thừa, đừng vội.","这儿有的是好吃的。|Zhèr yǒudeshì hǎochī de.|Ở đây thiếu gì đồ ngon."],None),
 P("整 + thời gian: cả, suốt","整天 / 整夜 / 整个 + N","整 = trọn vẹn, nhấn mạnh suốt cả khoảng thời gian.",
  ["他整天都在工作。|Tā zhěngtiān dōu zài gōngzuò.|Anh ấy làm việc suốt cả ngày."],None)],
 "q":[Q("别担心，机会＿＿。","有的是/有的/是有/有是的","有的是 = có thừa."),Q("他＿＿都在玩儿手机。","整天/整个/天整/全天天","整天 = suốt ngày."),Q("一方面要学习，＿＿要锻炼身体。","另一方面/一方面一/方面另/另外方面一","一方面…另一方面…"),Q("她得了一块＿＿。","银牌/银/牌银/金","块 + 银牌.")]}
G[1022]={"p":[
 P("抓住: nắm lấy (bổ ngữ 住)","抓住 + 机会/手…","住 chỉ kết quả cố định, giữ chặt.",
  ["要抓住这个机会。|Yào zhuāzhù zhège jīhuì.|Phải nắm lấy cơ hội này."],None),
 P("主张: chủ trương (động từ và danh từ)","S + 主张 + V ／ 这是我的主张","Đưa ra quan điểm nên làm thế nào.",
  ["我主张先做计划。|Wǒ zhǔzhāng xiān zuò jìhuà.|Tôi chủ trương lập kế hoạch trước."],None)],
 "q":[Q("你要抓＿＿这次机会。","住/到/上/开","抓住 = nắm lấy."),Q("我＿＿大家先讨论再决定。","主张/主意/张主/主要","主张 + V."),Q("学生要学会＿＿学习。","自主/主自/自己主/自主的的","自主学习 = tự học."),Q("岘港在越南＿＿。","中部/中间部/部中/中心部","中部 = miền Trung.")]}
G[1023]={"p":[
 P("被迫: bị buộc phải","S + 被迫 + V","Diễn tả hành động làm ngoài ý muốn, do hoàn cảnh ép buộc.",
  ["因为下雨，比赛被迫停止。|Yīnwèi xià yǔ, bǐsài bèipò tíngzhǐ.|Vì mưa, trận đấu buộc phải dừng."],None),
 P("摆脱: thoát khỏi","摆脱 + khó khăn/sự ràng buộc","Dùng với tân ngữ trừu tượng chỉ điều không mong muốn.",
  ["他终于摆脱了困难。|Tā zhōngyú bǎituō le kùnnan.|Cuối cùng anh ấy đã thoát khỏi khó khăn."],None)],
 "q":[Q("公司＿＿关门了。","被迫/迫被/被叫/让迫","被迫 + V."),Q("我们要＿＿这种坏习惯。","摆脱/脱摆/摆动/推开","摆脱 = thoát khỏi."),Q("这件事请你＿＿。","保密/密保/保守/秘保","保密 = giữ bí mật."),Q("桌子上＿＿着很多花。","摆/摆动/拿/放下","摆着 = được bày.")]}
G[1024]={"p":[
 P("不在乎: không quan tâm","S + 不在乎 + N/câu","Cho thấy thái độ không để ý, không bận lòng.",
  ["他不在乎别人怎么说。|Tā bú zàihu biérén zěnme shuō.|Anh ấy không quan tâm người khác nói gì."],None),
 P("抄 / 抄写: chép","把 + N + 抄写 + số lần","抄 thường mang nghĩa chép của người khác; 抄写 là chép lại để luyện tập.",
  ["请把生词抄写三遍。|Qǐng bǎ shēngcí chāoxiě sān biàn.|Hãy chép từ mới ba lần."],None)],
 "q":[Q("他＿＿钱，只想快乐。","不在乎/在不乎/不乎在/没在乎","不在乎 = không quan tâm."),Q("老师＿＿了很多作业。","布置/置布/安置/放置","布置作业 = giao bài."),Q("请把课文抄写两＿＿。","遍/次数/个/下","V + 遍 = lượt."),Q("他们在＿＿这个问题。","辩论/论辩/说论/讨辩","辩论 = tranh luận.")]}
G[1025]={"p":[
 P("穿上: mặc vào (bổ ngữ 上)","穿上 + quần áo","上 cho biết quần áo đã được mặc lên người.",
  ["外面冷，穿上外套吧。|Wàimiàn lěng, chuānshang wàitào ba.|Bên ngoài lạnh, mặc áo khoác vào đi."],None),
 P("Lượng từ 把 cho vật có tay cầm","一把尺 / 一把伞 / 一把椅子","Vật có tay cầm hoặc cầm bằng tay dùng 把.",
  ["请给我一把尺。|Qǐng gěi wǒ yì bǎ chǐ.|Cho tôi một cái thước."],None)],
 "q":[Q("天冷了，快把毛衣穿＿＿。","上/到/住/开","穿上 = mặc vào."),Q("这里不能＿＿。","抽烟/烟抽/吸收/抽奖","抽烟 = hút thuốc."),Q("请给我一＿＿尺。","把/个/张/条","把 + 尺."),Q("这件衣服的＿＿不对。","尺寸/寸尺/尺子/大寸","尺寸 = kích cỡ.")]}
G[1026]={"p":[
 P("大 + xưng hô: 大哥、大姐","大哥/大姐 + câu hỏi","Gọi người lạ lớn tuổi hơn một cách thân thiện, kể cả không có quan hệ họ hàng.",
  ["大姐，这个多少钱？|Dàjiě, zhège duōshao qián?|Chị ơi, cái này bao nhiêu?"],None),
 P("大规模 + V","大规模(地) + V","Trạng ngữ chỉ phạm vi lớn.",
  ["公司要大规模招人。|Gōngsī yào dà guīmó zhāo rén.|Công ty sắp tuyển người quy mô lớn."],None)],
 "q":[Q("那家工厂去年＿＿了。","倒闭/闭倒/关闭门/倒下","倒闭 = phá sản."),Q("这是一个＿＿的例子。","典型/型典/典范的/类型","典型 = điển hình."),Q("这样的生活太＿＿了。","单调/调单/简单调/单纯调","单调 = đơn điệu."),Q("我可以为他＿＿。","担保/保担/保证担/担心","担保 = bảo lãnh.")]}
G[1027]={"p":[
 P("不是…而是…","不是 + A，而是 + B","Phủ định A và khẳng định B là đúng.",
  ["不是我不想去，而是没有时间。|Bú shì wǒ bù xiǎng qù, ér shì méiyǒu shíjiān.|Không phải tôi không muốn đi, mà là không có thời gian."],"Giống \"không phải… mà là…\".","不是我不想去，但是没有时间。|不是我不想去，而是没有时间。"),
 P("度过: trải qua (thời gian)","度过 + khoảng thời gian","Tân ngữ là khoảng thời gian hoặc giai đoạn.",
  ["我们度过了一个愉快的周末。|Wǒmen dùguò le yí ge yúkuài de zhōumò.|Chúng tôi đã có một cuối tuần vui vẻ."],None)],
 "q":[Q("他不是老师，＿＿学生。","而是/但是/可是/还是","不是…而是…"),Q("我们在海边＿＿了一个假期。","度过/过度/度/过去","度过 + thời gian."),Q("这个问题不好＿＿。","对付/付对/对待付/应对付","对付 = đối phó."),Q("请给我开一张＿＿。","发票/票发/发表/车票","开发票 = xuất hóa đơn.")]}
G[1028]={"p":[
 P("Phân số: A 分之 B","Mẫu số + 分之 + tử số","Đọc mẫu số trước, tử số sau. Phần trăm: 百分之 + số.",
  ["三分之一的人同意。|Sān fēn zhī yī de rén tóngyì.|Một phần ba số người đồng ý.","百分之八十|bǎi fēn zhī bāshí|80%"],"Ngược tiếng Việt: \"một phần ba\" → 三分之一.","一分之三|三分之一"),
 P("非 + tính từ/danh từ (văn viết)","非 = không phải, phi…","Dùng trong từ ghép trang trọng: 非常, 非法, 非正式.",
  ["这是非正式的会议。|Zhè shì fēi zhèngshì de huìyì.|Đây là cuộc họp không chính thức."],None)],
 "q":[Q("40% 读作：百分之＿＿。","四十/四/十四/四百","百分之 + số."),Q("1/4 读作：＿＿。","四分之一/一分之四/四之分一/分四一","Mẫu số + 分之 + tử số."),Q("别＿＿注意力。","分散/散分/分开散/离散","分散注意力."),Q("这条路暂时＿＿了。","封闭/闭封/关封/封关","封闭 = phong tỏa.")]}
G[1029]={"p":[
 P("归 + người: thuộc về","N + 归 + người","Diễn tả quyền sở hữu hoặc trách nhiệm thuộc về ai.",
  ["这本书归你了。|Zhè běn shū guī nǐ le.|Cuốn sách này thuộc về bạn."],None),
 P("Đơn vị đo: 毫米、毫升","số + 毫米/毫升","Đơn vị nhỏ nhất thường gặp, không cần lượng từ.",
  ["这瓶水是五百毫升。|Zhè píng shuǐ shì wǔbǎi háoshēng.|Chai nước này 500 ml."],None,"五百个毫升|五百毫升")],
 "q":[Q("这件事＿＿你管。","归/给/让/被","归 + người."),Q("误差不能超过一＿＿。","毫米/毫/米毫/个毫米","Số + 毫米."),Q("这句话有什么＿＿？","含义/意含/含有/意义含","含义 = hàm ý."),Q("这家公司＿＿电池。","供应/应供/供给应/提应","供应 = cung ứng.")]}
G[1030]={"p":[
 P("汇报 (lên cấp trên) và 报告","向 + cấp trên + 汇报 + công việc","汇报 hướng lên cấp trên; 报告 vừa là động từ vừa là danh từ \"bản báo cáo\".",
  ["我向经理汇报工作。|Wǒ xiàng jīnglǐ huìbào gōngzuò.|Tôi báo cáo công việc với giám đốc."],None,"我汇报经理工作。|我向经理汇报工作。"),
 P("教训: bài học (danh từ)","这是一个教训 ／ 吸取教训","Kinh nghiệm rút ra từ sai lầm.",
  ["这次失败是一个教训。|Zhè cì shībài shì yí ge jiàoxun.|Lần thất bại này là một bài học."],None)],
 "q":[Q("我每周＿＿经理汇报一次。","向/给/对/跟着","向 + người + 汇报."),Q("我们要吸取这次的＿＿。","教训/训教/教育/学习","吸取教训."),Q("这是一个难得的＿＿。","机遇/遇机/机会遇/遇见","机遇 = thời cơ."),Q("说话也需要＿＿。","技巧/巧技/技术巧/技能巧","技巧 = kỹ năng.")]}
G[1031]={"p":[
 P("Bổ ngữ khả năng: 看不起、离不开","V + 不 + bổ ngữ (không thể…) ／ V + 得 + bổ ngữ","Chen 不 vào giữa động từ và bổ ngữ để nói không thể đạt kết quả. Một số từ đã cố định nghĩa: 看不起 = coi thường, 离不开 = không thể thiếu.",
  ["别看不起别人。|Bié kànbuqǐ biérén.|Đừng coi thường người khác.","我离不开手机。|Wǒ líbukāi shǒujī.|Tôi không rời được điện thoại."],None,"我离开不手机。|我离不开手机。")],
 "q":[Q("你别＿＿他，他很努力。","看不起/不看起/看不上去/没看起","看不起 = coi thường."),Q("鱼＿＿水。","离不开/不离开/离开不/没离开","离不开 = không thể thiếu."),Q("请把答案写在＿＿里。","括号/号括/括/号码","括号 = dấu ngoặc."),Q("领导下周来＿＿工作。","考察/察考/考试/观察考","考察 = khảo sát.")]}
G[1032]={"p":[
 P("没想到: không ngờ","没想到 + câu","Diễn tả điều bất ngờ, vượt ngoài dự đoán.",
  ["没想到你也在这儿。|Méi xiǎngdào nǐ yě zài zhèr.|Không ngờ bạn cũng ở đây."],None),
 P("率先: đi đầu","S + 率先 + V","Làm việc gì trước người khác, đi tiên phong (văn viết).",
  ["他率先完成了任务。|Tā shuàixiān wánchéng le rènwu.|Anh ấy là người đầu tiên hoàn thành nhiệm vụ."],None)],
 "q":[Q("＿＿他这么快就回来了。","没想到/没想/不想到/想不","没想到 = không ngờ."),Q("做事不能＿＿。","马虎/虎马/马上/粗马","马虎 = cẩu thả."),Q("——是他吗？——＿＿，就是他。","没错/不错了/没有错的/错没","没错 = đúng rồi."),Q("这个项目被＿＿了计划。","列入/入列/列为入/进入列","列入 + 计划.")]}
G[1033]={"p":[
 P("难免: khó tránh khỏi","难免 + 会 + V ／ 是难免的","Diễn tả điều khó tránh trong hoàn cảnh nhất định.",
  ["刚开始工作，难免会犯错。|Gāng kāishǐ gōngzuò, nánmiǎn huì fàn cuò.|Mới đi làm khó tránh khỏi sai sót."],None),
 P("默默(地) + V","默默地 + V","Làm việc lặng lẽ, không nói ra.",
  ["他默默地帮助别人。|Tā mòmò de bāngzhù biérén.|Anh ấy lặng lẽ giúp đỡ người khác."],None)],
 "q":[Q("第一次说汉语，＿＿会紧张。","难免/免难/难道/避免","难免 = khó tránh."),Q("妈妈＿＿地为我们做了很多事。","默默/默/静静的地/安默","默默地 + V."),Q("昨天晚上我＿＿了奶奶。","梦见/见梦/做梦见/梦到见","梦见 = mơ thấy."),Q("你应该去看＿＿。","内科/科内/内部/内容","看内科.")]}
G[1034]={"p":[
 P("迫切: cấp bách","迫切(地) + 需要/希望","Thường đi với 需要, 希望, 要求.",
  ["我们迫切需要你的帮助。|Wǒmen pòqiè xūyào nǐ de bāngzhù.|Chúng tôi rất cần sự giúp đỡ của bạn."],None),
 P("平方(米): diện tích","số + 平方米","Đơn vị diện tích; khẩu ngữ hay nói tắt 平米.",
  ["这套房子九十平方米。|Zhè tào fángzi jiǔshí píngfāngmǐ.|Căn hộ này 90 mét vuông."],None)],
 "q":[Q("公司＿＿需要新的技术人员。","迫切/切迫/急迫切/迫","迫切需要."),Q("你的看法太＿＿了。","片面/面片/一面/方面","片面 = phiến diện."),Q("合同的＿＿是两年。","期限/限期了/时期限/期间限","期限 = thời hạn."),Q("喝完咖啡我＿＿多了。","清醒/醒清/清楚醒/明白","清醒 = tỉnh táo.")]}
G[1035]={"p":[
 P("Lượng từ động lượng 圈: vòng","V + số + 圈","Đếm số vòng của hành động chạy, đi.",
  ["我们在公园跑了三圈。|Wǒmen zài gōngyuán pǎo le sān quān.|Chúng tôi chạy ba vòng công viên."],None,"我们跑三圈了公园。|我们在公园跑了三圈。"),
 P("使劲: dùng sức","使劲(地) + V ／ 使劲儿","Làm gì đó bằng nhiều sức.",
  ["使劲推一下门。|Shǐjìn tuī yíxià mén.|Đẩy mạnh cửa một cái."],None)],
 "q":[Q("他每天跑五＿＿。","圈/次圈/个/条","V + số + 圈."),Q("门打不开，你＿＿推一下。","使劲/劲使/用劲儿用/力使","使劲 + V."),Q("我把刚才的话＿＿。","收回/回收/收到/拿回来了","收回 = rút lại."),Q("＿＿我去了上海。","上个月/上月个/个上月/月上个","上个月 = tháng trước.")]}
G[1036]={"p":[
 P("睡着 (zháo): bổ ngữ kết quả 着","睡着 / 没睡着","着 đọc zháo khi làm bổ ngữ kết quả, nghĩa là \"đạt được\": ngủ được, ngủ thiếp đi.",
  ["我看着电视就睡着了。|Wǒ kàn zhe diànshì jiù shuìzháo le.|Tôi xem tivi rồi ngủ thiếp đi.","昨晚我没睡着。|Zuówǎn wǒ méi shuìzháo.|Tối qua tôi không ngủ được."],"Phân biệt với 着 (zhe) chỉ trạng thái đang diễn ra.","昨晚我没睡着了。|昨晚我没睡着。")],
 "q":[Q("昨天太吵了，我一直没睡＿＿。","着/到/好了/完","睡着 = ngủ được."),Q("这件衣服是＿＿，很便宜。","特价/价特/特别价/价格特","特价 = giá khuyến mãi."),Q("我要一个午餐＿＿。","套餐/餐套/套饭/饭套","套餐 = suất ăn."),Q("请少用＿＿。","塑料袋/袋塑料/塑袋料/料塑袋","塑料袋 = túi ni lông.")]}
G[1037]={"p":[
 P("透: thấu, hoàn toàn (bổ ngữ mức độ)","Adj/V + 透 (+ 了)","Nhấn mạnh mức độ triệt để: 湿透 ướt sũng, 看透 nhìn thấu.",
  ["衣服都湿透了。|Yīfu dōu shī tòu le.|Quần áo ướt sũng cả rồi."],None),
 P("途中: trên đường","在 + (V) + 途中","Chỉ thời điểm đang di chuyển giữa chừng.",
  ["他在回家途中遇到了朋友。|Tā zài huí jiā túzhōng yùdào le péngyou.|Trên đường về nhà anh ấy gặp bạn."],None)],
 "q":[Q("下大雨，我全身都湿＿＿了。","透/完/到/住","Adj + 透."),Q("他在上班＿＿出了车祸。","途中/中途中/路途/中路","在…途中."),Q("机器不能完全＿＿人。","替代/代替代/替/代","替代 = thay thế."),Q("客人＿＿了服务员。","投诉/诉投/投资/告投","投诉 = khiếu nại.")]}
G[1038]={"p":[
 P("未必: chưa chắc","S + 未必 + V/Adj","Phủ định nhẹ một khả năng; trang trọng hơn 不一定.",
  ["他说的未必是真的。|Tā shuō de wèibì shì zhēn de.|Điều anh ấy nói chưa chắc là thật."],None),
 P("无所谓: sao cũng được","…都无所谓 ／ 我无所谓","Cho thấy không quan trọng, không bận tâm.",
  ["去哪儿吃都无所谓。|Qù nǎr chī dōu wúsuǒwèi.|Ăn ở đâu cũng được."],None)],
 "q":[Q("贵的东西＿＿好。","未必/必未/不必/未","未必 = chưa chắc."),Q("今天还是明天，我都＿＿。","无所谓/所无谓/无谓所/没所谓","无所谓 = sao cũng được."),Q("请代我＿＿你的父母。","问候/候问/问好候/问题","问候 = hỏi thăm."),Q("她工作很＿＿。","细致/致细/细心致/仔致","细致 = tỉ mỉ.")]}
G[1039]={"p":[
 P("一般来说: nói chung","一般来说，+ câu","Đưa ra nhận định chung, áp dụng cho đa số trường hợp.",
  ["一般来说，周末人比较多。|Yìbān lái shuō, zhōumò rén bǐjiào duō.|Nói chung cuối tuần đông người hơn."],None),
 P("在 + người + 眼里: trong mắt ai","在 + người + 眼里，+ nhận xét","Diễn tả cách nhìn của một người.",
  ["在妈妈眼里，我永远是孩子。|Zài māma yǎnli, wǒ yǒngyuǎn shì háizi.|Trong mắt mẹ, tôi mãi là đứa trẻ."],None)],
 "q":[Q("＿＿，早上的空气比较好。","一般来说/一般说来说/来说一般/一般说","一般来说 = nói chung."),Q("在老师＿＿，他是个好学生。","眼里/眼中里/眼睛/里眼","在…眼里."),Q("会议＿＿到下周。","延期/期延/延续/推期","延期 = hoãn."),Q("效果很＿＿。","显著/著显/明著/显明著","显著 = rõ rệt.")]}
G[1040]={"p":[
 P("一再 / 再三: nhiều lần","一再 + V ／ 再三 + V (thường với 考虑, 要求, 说明)","Nhấn mạnh hành động lặp lại nhiều lần. 再三 còn đứng sau động từ: 考虑再三.",
  ["他一再说对不起。|Tā yízài shuō duìbuqǐ.|Anh ấy xin lỗi hết lần này đến lần khác.","我考虑再三，决定去。|Wǒ kǎolǜ zàisān, juédìng qù.|Cân nhắc nhiều lần, tôi quyết định đi."],None),
 P("一律: nhất loạt","S + 一律 + V","Mọi đối tượng đều như nhau, không ngoại lệ (văn quy định).",
  ["所有人一律不能吸烟。|Suǒyǒu rén yílǜ bù néng xīyān.|Mọi người đều không được hút thuốc."],None)],
 "q":[Q("我＿＿提醒他，可是他不听。","一再/再一/一次/再次一","一再 + V."),Q("外人＿＿不能进入。","一律/律一/一起/一样律","一律 = nhất loạt."),Q("这件事＿＿了大家的注意。","引起/起引/引导起/引来起","引起注意."),Q("老师＿＿学生思考。","引导/导引/引起/领导引","引导 = hướng dẫn.")]}
G[1041]={"p":[
 P("圆满 + 结束/完成","V + 得 + 很圆满 ／ 圆满(地) + V","Diễn tả việc kết thúc tốt đẹp, trọn vẹn.",
  ["会议圆满结束了。|Huìyì yuánmǎn jiéshù le.|Hội nghị kết thúc tốt đẹp."],None),
 P("打 + 折: giảm giá","打 + số + 折","Số chỉ phần phải trả: 打八折 = trả 80%, tức giảm 20%.",
  ["这件衣服打八折。|Zhè jiàn yīfu dǎ bā zhé.|Bộ quần áo này giảm 20%."],"Ngược thói quen Việt: 八折 = giảm 20%, không phải giảm 80%.","打二折 (= giảm 20%)|打八折 (= giảm 20%)")],
 "q":[Q("打七折就是便宜百分之＿＿。","三十/七十/七/三","七折 = trả 70%, giảm 30%."),Q("比赛＿＿结束了。","圆满/满圆/完满了/圆圆","圆满结束."),Q("这次活动由我们公司＿＿。","赞助/助赞/帮赞/赞赏","赞助 = tài trợ."),Q("我们要＿＿困难。","战胜/胜战/战斗胜/打胜","战胜困难.")]}
G[1042]={"p":[
 P("…之一: một trong những…","(最) + Adj + 的 + N + 之一","Chỉ một thành viên trong một nhóm; thường đi với 最.",
  ["这是我最喜欢的城市之一。|Zhè shì wǒ zuì xǐhuan de chéngshì zhī yī.|Đây là một trong những thành phố tôi thích nhất."],"Ngược tiếng Việt: \"một trong những…\" đứng đầu, 之一 đứng cuối.","之一我最喜欢的城市|我最喜欢的城市之一"),
 P("征求 + 意见","向 + người + 征求意见","Xin ý kiến một cách trang trọng.",
  ["我想征求一下你的意见。|Wǒ xiǎng zhēngqiú yíxià nǐ de yìjiàn.|Tôi muốn xin ý kiến của bạn."],None)],
 "q":[Q("长城是中国最有名的地方＿＿。","之一/一之/之中一/一个","…之一."),Q("公司向员工＿＿意见。","征求/求征/要求意/请求征","征求意见."),Q("别＿＿话题。","转移/移转/转动/转身","转移话题."),Q("前边路口向左＿＿。","转弯/弯转/转身弯/拐转","转弯 = rẽ.")]}
assert len(G)==42
for k,v in G.items():
    for q in v['q']:
        assert len(q['o'])==4 and len(set(q['o']))==4, (k,q)
    for p in v['p']:
        for e in p['ex']: assert len(e)==3,(k,e)
        if 'm' in p: assert len(p['m'])==2,(k,p['m'])
D=json.load(open('/home/claude/luyen-noi-hsk/data/grammar.json'))
for k,v in G.items(): D[str(k)]=v
json.dump(D,open('/home/claude/luyen-noi-hsk/data/grammar.json','w'),ensure_ascii=False,separators=(',',':'))
print('ok',len(D), sum(len(v['p']) for v in G.values()),'điểm',sum(len(v['q']) for v in G.values()),'câu')
