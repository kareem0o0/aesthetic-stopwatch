"""Builds data/tracks.json: the music that is always there. A = archive.org item | file | title | artist | mood | licence, W = Commons file | title | artist | licence."""
import json, hashlib, pathlib, urllib.parse as U
CC0="CC0"; 
A=[]
l="Loyalty Freak Music"
for f,t in (("01_-_Coexistenz","Coexistenz"),("02_-_Everyone","Everyone"),("03_-_Chillin_with_a_drink_at_the_club","Chillin with a drink"),("04_-_You_know_why","You know why"),("05_-_Traveling_in_your_mind","Traveling in your mind"),("06_-_People_are_spinning","People are spinning"),("07_-_Monarch_of_the_street","Monarch of the street")):
    A.append(("LoyaltyFreakMusicTOCHILLANDSTAYAWAKE20170923132621469",f"Loyalty_Freak_Music_-_{f}.mp3",t,l,"beats",CC0))
p="Loyalty Freak Music - LOFI AMBIENT SONGS ! - "
for f,t in (("01 Lack of Color - Drowning in your smile","Drowning in your smile"),("03 Lack of Color - Aeroplane","Aeroplane"),("04 Lack of Color - I'm glad you are here with me","I'm glad you are here"),("07 I hope you're happy","I hope you're happy"),("08 Lack of Color - Sugar and coffee","Sugar and coffee")):
    A.append(("loyalty-freak-music-lofi-ambient-songs",p+f+".mp3",t,l,"beats",CC0))
A.append(("loyalty-freak-music-chill-for-real","Loyalty Freak Music - CHILL FOR REAL ! - 05 Soft as a dry pillow.mp3","Soft as a dry pillow",l,"beats",CC0))
A.append(("komiku-cliff-road-chill","Komiku - Cliff Road Chill.mp3","Cliff Road Chill","Komiku","beats",CC0))
for i,f,t in (("sb_reverie","sb_reverie.mp3","Reverie"),("Scott_Buckley-moonlight","Moonlight.mp3","Moonlight"),("sb_insearchofsolitude","sb_insearchofsolitude.mp3","In Search of Solitude"),("passage-of-time","PassageOfTime.mp3","Passage of Time"),("adrift-among-infinite-stars","AdriftAmongInfiniteStars.mp3","Adrift Among Infinite Stars"),("last-and-first-light","LastAndFirstLight.mp3","Last and First Light")):
    A.append((i,f,t,"Scott Buckley","ambient","CC BY 4.0"))
q="Lee Rosevere - Music For Podcasts 6 - "
for f,t in (("01 Let That Sink In","Let That Sink In"),("02 Thought Bubbles","Thought Bubbles"),("06 Cloudloop","Cloudloop"),("08 HEAVN","HEAVN"),("13 All I Have Left Are These Photographs","These Photographs"),("16 The Little Painter Man","The Little Painter Man")):
    A.append(("leerosevere_musicforpodcasts_6",q+f+".mp3",t,"Lee Rosevere","ambient","CC BY 4.0"))
A.append(("holizna-cc-0-cosmic-waves","HoliznaCC0 - DreamScape.mp3","DreamScape","HoliznaCC0","ambient",CC0))
A.append(("holizna-cc-0-cosmic-waves","HoliznaCC0 - Cosmic Waves.mp3","Cosmic Waves","HoliznaCC0","ambient",CC0))
W=[("Gymnopedie No. 1..ogg","Gymnopédie No. 1 (Satie)","Teknopazzo",CC0),("Gymnopédie no.3.ogg","Gymnopédie No. 3 (Satie)","Teknopazzo",CC0),
("Clair de lune (Claude Debussy) Suite bergamasque.ogg","Clair de lune (Debussy)","Public domain recording","Public domain"),
("Chopin, Nocturne op 32 no 1.ogg","Nocturne Op. 32 No. 1 (Chopin)","Constantin Stephan","CC BY-SA 4.0"),
("Chopin - Nocturne No. 19 in E minor, Op. 72 No. 1 (Luke Faulkner).flac","Nocturne No. 19 (Chopin)","Luke Faulkner","Public domain"),
("Chopin - Nocturne No. 11 in G minor, Op. 37 No. 1 (Luis Sarro).flac","Nocturne No. 11 (Chopin)","Luis Sarro","Public domain"),
("Chopin - Nocturne in E-flat Op-9 No-2 (Piano Performance by eldüendesüarez).wav","Nocturne Op. 9 No. 2 (Chopin)","eldüendesüarez","CC BY-SA 4.0"),
("Chopin - Nocturne in D-flat Op-27 No-2 (Piano Performance by eldüendesüarez).wav","Nocturne Op. 27 No. 2 (Chopin)","eldüendesüarez","CC BY-SA 4.0"),
("Kevin MacLeod - Winter Reflections.ogg","Winter Reflections","Kevin MacLeod","CC BY 3.0"),("Kevin MacLeod - Autumn Day.ogg","Autumn Day","Kevin MacLeod","CC BY 3.0")]
out=[]
for i,f,t,a,m,lic in A:
    u=f"https://archive.org/download/{i}/{U.quote(f)}"
    out.append({"id":"t"+hashlib.md5(u.encode()).hexdigest()[:8],"url":u,"name":t,"by":a,"mood":m,"licence":lic,"page":f"https://archive.org/details/{i}"})
for f,t,a,lic in W:
    n=f.replace(" ","_"); h=hashlib.md5(n.encode()).hexdigest(); e=U.quote(n)
    u=f"https://upload.wikimedia.org/wikipedia/commons/transcoded/{h[0]}/{h[:2]}/{e}/{e}.mp3"
    out.append({"id":"t"+hashlib.md5(u.encode()).hexdigest()[:8],"url":u,"name":t,"by":a,"mood":"ambient" if "Kevin" in a else "piano","licence":lic,"page":"https://commons.wikimedia.org/wiki/File:"+e})
# Mix the artists, so the list does not open with one name thirteen times.
by={}
for t in out: by.setdefault(t["by"],[]).append(t)
out=[x[2] for x in sorted((((k+.5)/len(v)),n,t) for n,v in enumerate(by.values()) for k,t in enumerate(v)) ]
root=pathlib.Path(__file__).resolve().parent.parent
(root/"data/tracks.json").write_text(json.dumps({"moods":[["beats","Soft beats"],["piano","Quiet piano"],["ambient","Ambient"]],"tracks":out},ensure_ascii=False,indent=0),encoding="utf-8")
print(len(out))
