"""Builds data/scenes.json from the hand-picked list below.
P = Pixabay loop: path | category | name | author | length | flags (t = tall, q = released later, one a day)
C = Wikimedia Commons clip: file title | category | name | start | end | speed
"""
import json, pathlib
# Full HD on paper but soft, blocky or pixel art when seen on a big screen.
left_out = []  # the nightly job never brings these back
SOFT = {"331618","319697","330218","315076","287273","337111","130876","293932","247657","377387","360124","300904","248092",
 "96369e12","d2495653","f2d36f27","863c008e","32aa8d30","dc164469","94208f93","6e8e7cdb","ed6aa2ce","8d000e80","d1588889","1ca0e1df","e5f6c741","65fd2b32","e666d35a"}
SIZES = json.loads((pathlib.Path(__file__).parent/"sizes.json").read_text())  # real sizes, measured with tools/sizes.html
CATS = [
 ("lofi","Lofi rooms","#ffc98a"),("rain","Rainy windows","#a9c8ff"),("pets","Sleepy cats & dogs","#ffd0a6"),
 ("cozy","Cabins & fireplaces","#ffb37a"),("city","City nights","#ffb3d1"),("water","Sea & rivers","#a8e0e6"),
 ("forest","Forest & fog","#bfe0b8"),("sky","Clouds & sunsets","#ffc2a3"),("stars","Stars & northern lights","#b7f0cf"),
 ("snow","Snow","#dbe9ff"),("light","Quiet light","#e6d5ff")]
P = """
2025/08/17/297863|lofi|Reading by the lamp|TuneZoro|64|
2025/10/23/311602|lofi|Night train|TuneZoro|64|
2025/11/08/314688|lofi|Hill above the city|TuneZoro|64|
2026/01/24/330062|lofi|Laptop at twilight|TuneZoro|63|
2025/10/15/310025|lofi|Drawing through the night|TuneZoro|64|
2025/05/03/276498|lofi|Exam week|Earth_to_Infinity|52|
2025/08/16/297736|lofi|Greenhouse notes|TuneZoro|72|
2026/06/23/360380|lofi|Fireside nap|Orianty|22|
2025/04/09/270983|lofi|Cabin above the lake|MrBones03|5|
2026/09/29/379719|lofi|Study hour|Turning_Pages|8|
2026/07/13/363704|lofi|Writing under the moon|Turning_Pages|10|t
2024/05/30/214500|lofi|Homework at dusk|Earth_to_Infinity|63|q
2026/04/12/345955|lofi|Reading with the cats|TuneZoro|64|q
2026/09/19/377388|lofi|Laptop and neon|Turning_Pages|8|q
2024/12/25/248668|lofi|Pink living room|Pixabay artist|10|q
2026/04/10/345710|lofi|Afternoon notes|sun4real|9|q
2024/06/05/215407|lofi|The late lamp|Earth_to_Infinity|60|q
2026/02/01/331618|rain|Rain at the lake cafe|camilatpb|6|
2025/12/03/319697|rain|Desk over the rainy valley|camilatpb|6|
2026/01/25/330218|rain|Writing at sunset|camilatpb|6|
2025/11/10/315076|rain|Cafe by the harbour|camilatpb|6|
2025/06/22/287273|rain|Bed, book and dog|yourillustration|9|
2024/09/03/229513|rain|Rain from the bed|yourillustration|9|
2026/02/28/337111|rain|Knight watching the rain|Forgotten-Hero-Records|5|
2026/09/19/377387|rain|Steam and neon|Turning_Pages|8|
2026/09/15/376431|rain|Balcony in the rain|Turning_Pages|8|
2026/07/13/363703|rain|Rain on the train window|Turning_Pages|10|t
2026/09/15/376433|rain|Window seat|Turning_Pages|8|t
2024/12/19/247657|rain|Corner table|Five_Art_AI|8|t
2025/03/19/265906|rain|City room in the rain|Li_And|8|q
2022/08/07/126997-737419656|rain|Umbrella through the glass|Joe_hackney|60|q
2022/09/11/130876-748595913|rain|Foggy porch|Joe_hackney|60|q
2026/06/22/360124|rain|The late bus|SilenceBoyV_4|8|q
2026/09/15/376434|rain|Tea on the balcony|Turning_Pages|8|tq
2024/12/11/246241|pets|Cat on a rainy night|Earth_to_Infinity|75|
2025/04/07/270507|pets|Cat at sunset|Earth_to_Infinity|59|
2024/12/11/246242|pets|Cat by the fire|Earth_to_Infinity|58|
2026/04/11/345856|pets|Cat on the desk|TuneZoro|64|
2024/12/11/246243|pets|Cat watching the city|Earth_to_Infinity|76|
2025/10/27/312345|pets|Asleep on the books|TuneZoro|64|
2026/04/11/345838|pets|Dog beside the desk|TuneZoro|61|
2025/09/02/301247|pets|Cat on the train|Earth_to_Infinity|29|
2024/12/16/246984|cozy|Porch with a fire|DanielKapelrud|30|
2023/06/20/168104-838533643|cozy|Moonlit lake house|Shayea_Kim|60|
2023/10/21/185977-876963300|cozy|Autumn hearth|LofiPlace|10|
2024/05/31/214588|cozy|Castle library|Monk_Vadim|78|
2023/09/27/182592-868916643|cozy|Round window library|阿图赫|39|
2024/03/28/205921|cozy|Mountain bedroom|ryllium_4|20|
2024/12/21/248089|cozy|Cabin corner|Five_Art_AI|8|t
2025/02/17/258729|cozy|Red room fireplace|DanielKapelrud|30|q
2025/07/28/293932|cozy|Steam by the window|MarMarol|9|q
2024/12/17/247096|cozy|Drawing room fire|DanielKapelrud|30|q
2025/02/20/259519|cozy|Porch in spring|DanielKapelrud|30|q
2023/06/18/167688-837428971|cozy|Garden windows|Shayea_Kim|60|q
2024/02/25/201947-916877801|cozy|Empty cafe|Visual_Laurence|30|q
2021/10/27/93480-640562082|cozy|Three candles|jrydertr|59|q
2023/06/03/165599-832964021|cozy|Cafe in blossom|Shayea_Kim|60|q
2025/07/01/288914|city|Foggy road cafe|Kuzu420|30|
2025/07/31/294606|city|Camper in the treetops|Natsu_444|24|
2025/10/23/311563|city|Umbrella street|TuneZoro|61|
2025/08/31/300904|city|Rainy corner|Silenceboyv2|8|
2024/03/10/203645-921832577|city|Cafe and the blue car|Visual_Laurence|30|
2024/12/19/247738|city|Neon street|TenDuck|10|t
2026/09/20/377712|city|Lantern street|Turning_Pages|8|t
2024/07/07/219912|city|Beach motel|Visual_Laurence|30|q
2023/11/01/187387-880363230|forest|Camp by the lake|LofiPlace|20|
2023/10/20/185751-876533030|forest|Cabin in autumn rain|Shayea_Kim|60|
2025/08/19/298371|forest|Blue forest|Vogue0987|9|t
2025/11/27/318294|forest|Bench by the lake|Silenceboyv_3|8|q
2023/03/11/154219-807166887|forest|Mushroom village|Monk_Vadim|34|q
2024/11/26/243342|snow|Coffee shop in the snow|DanielKapelrud|60|
2024/07/17/221679|snow|Watching the snow|Earth_to_Infinity|60|
2025/08/11/296693|snow|Guitar in the snow|Earth_to_Infinity|44|
2024/12/17/247183|snow|Christmas desk|Earth_to_Infinity|63|
2024/12/02/244362|snow|Snowy porch|DanielKapelrud|30|q
2024/12/21/248092|snow|Retro winter room|Earth_to_Infinity|76|q
2024/11/23/242924|snow|Coffee on a white street|DanielKapelrud|60|q
2022/12/07/141924-778907104|snow|Blue winter window|Joe_hackney|80|q
"""
C = """
Radevormwald - Raindrops on a window 10 (1) ies.webm|rain|Raindrops, close up|4|120|1
Radevormwald - Raindrops on a window 08 (1) ies.webm|rain|Raindrops on the glass|4|120|1
Radevormwald - Raindrops on a window 07 (1) ies.webm|rain|Grey afternoon rain|4|115|1
Radevormwald - Raindrops on a window 11 (1) ies.webm|rain|Rain over the fields|4|115|1
♥♥ Relaxing 3 Hour Video of a Waterfall on an Ocean Beach at Sunset.webm|water|Hidden cove|60|1200|1
♥♥ Very Relaxing 3 Hour Video of SMALL Waterfall.webm|water|Small waterfall|60|1200|1
Kaneyamanotaki Waterfall Movie.webm|water|Twin waterfalls|1|29|0.8
Tresaith Waterfall.ogv|water|Waterfall by the sea|0|7|0.8
Close up of lake.webm|water|Lake ripples|1|11|0.7
Gulls on Sandbar.webm|water|Still morning water|2|58|0.9
Mouth of Mission Creek.webm|water|Misty creek|4|58|0.9
Waves crashing on rocks off Beach 4, Kalaloch Beach, Washington 01.webm|water|Rocks at dusk|2|45|0.8
Capillary waves from rain drops - Kanagawa - 2026 June 20.webm|water|Rain on still water|2|41|0.8
Zeitraffer vom Sonnenuntergang über dem Meer (Juli 2024).webm|water|Sunset over the sea|1|17|0.6
Time lapse of low clouds drifting across taiga of Russia.webm|forest|Low clouds over the taiga|2|61|0.8
TIME LAPSE KASAULI.webm|forest|Hills above the clouds|1|21|0.6
-TravelTuesday with My Public Lands (23825649569).webm|forest|Fog in the valley|0|7|0.5
♥♥ Relaxing Sunrise, Waterfall, and Birds at Grand Canyon of the Yellowstone (2 hours).webm|forest|Canyon at sunrise|60|900|1
Clouds at sunset (time lapse).webm|sky|Pink clouds|1|29|0.6
Clouds (time lapse).webm|sky|Lilac sky|1|21|0.6
Free HD stock video - time lapse clouds with sun rays.webm|sky|Sun through the clouds|1|27|0.6
Grand Canyon Clouds time lapse VP8.webm|sky|Grand Canyon shadows|0|10|0.5
Lenticular cloud over Longs Peak, Colorado (time lapse).ogv|sky|Cloud over the peak|1|28|0.6
Time-lapse recording of a lenticular cloud.webm|sky|The floating cloud|1|20|0.6
Algonquin Sunset 2560.webm|sky|Sunset over Algonquin|1|21|0.6
Sunset tokyoarea-timelapse-2019-03-17.webm|sky|Tokyo sunset|1|29|0.6
Mount Fuji at sunset (timelapse).webm|sky|Mount Fuji at dusk|1|40|0.7
2011-09-01 22-07-18-timelapse-nuages-nuit-salbert-47.659242-6.814088.ogv|sky|Amber night clouds|0|10|0.5
Second Glow (video).webm|sky|Second glow|1|18|0.6
Silom Sunset Timelapse by Don Ramey Logan.webm|city|Bangkok lights|60|285|0.7
Nordlys i Kjærfjorden.webm|stars|Northern lights over the fjord|0|9|0.5
Aurora timelapse.ogv|stars|Green fire|1|18|0.5
Aurora 2.webm|stars|Red aurora|2|95|0.6
Aurora reflection October.webm|stars|Aurora in the water|1|33|0.5
Time lapse video of aurora australia.webm|stars|Southern lights|1|21|0.5
Foggy Aurora DSC03334.webm|stars|Violet aurora in the fog|1|80|0.6
Air traffic in the Swiss night sky as seen from Oeschinensee Video by Giles Laurent.webm|stars|Milky Way over the Alps|0|10|0.5
The Milky Way over the Oasis of Mara (29954101654).webm|stars|Milky Way over the oasis|0|7|0.5
Snow falling in Charlton MA 2025-12-14.webm|snow|Snow in the woods|1|14|0.7
Falling Powder overlies melt-water flowing down Hachey Creek in Myra-Bellevue Park, British Columbia.webm|snow|Creek under the snow|1|14|0.7
"""
scenes=[]; q=0
for l in P.strip().splitlines():
    path,cat,name,by,n,f=l.split('|'); pid=path.split('/')[-1].split('-')[0]
    z=SIZES.get(pid,{})
    if pid in SOFT: continue
    if not any(w*h >= 1920*1080*.97 for w,h in z.values()): print("left out, not sharp enough:",name); continue
    s={"id":"p"+pid,"src":"pixabay","path":path,"cat":cat,"name":name,"by":by,"len":int(n),"sizes":z}
    if 't' in f: s["tall"]=True
    if 'q' in f: s["q"]=1
    scenes.append(s)
# spread the queue across categories so consecutive days differ
qs=[s for s in scenes if s.get("q")]; order=[]; by={}
for s in qs: by.setdefault(s["cat"],[]).append(s)
while any(by.values()):
    for c in list(by):
        if by[c]: order.append(by[c].pop(0))
for i,s in enumerate(order): s["q"]=i+1
for l in C.strip().splitlines():
    t,cat,name,a,b,r=l.split('|')
    import hashlib
    if hashlib.md5(t.encode()).hexdigest()[:8] in SOFT:
        left_out.append(t); continue
    scenes.append({"id":"c"+hashlib.md5(t.encode()).hexdigest()[:8],"src":"commons","file":t,"cat":cat,"name":name,"start":float(a),"end":float(b),"rate":float(r)})
for i,n in (("aurora","Aurora, painted by code"),("silk","Slow silk"),("glass","Rain on glass, painted by code"),("dusk","Plain dusk")):
    scenes.append({"id":"x"+i,"src":"code","shader":i,"cat":"light","name":n})
out={"queueStart":"2026-12-26","categories":[{"id":a,"name":b,"accent":c} for a,b,c in CATS],"scenes":scenes}
root=pathlib.Path(__file__).resolve().parent.parent
out["leftOut"] = left_out
(root/"data/scenes.json").write_text(json.dumps(out,ensure_ascii=False,indent=0),encoding="utf-8")
from collections import Counter
print(len(scenes),len(order),Counter(s["cat"] for s in scenes))
