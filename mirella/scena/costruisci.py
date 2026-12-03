import bpy, bmesh, json, math, random, os, sys
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

root = Path(__file__).resolve().parents[1]
assets = root / 'dist' / 'assets'
scene_dir = root / 'scena'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
random.seed(17)
def group(name):
    global collection
    collection = bpy.data.collections.new(name)
    scene.collection.children.link(collection)
def linear(v):
    v=int(v,16)/255
    return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
def mat(name, color, metallic=0, rough=.62):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*[linear(color[i:i+2]) for i in (0,2,4)],1)
    m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=m.diffuse_color
    bs.inputs['Metallic'].default_value=metallic
    bs.inputs['Roughness'].default_value=rough
    return m
ink=mat('Blu oltremare','263653')
navy=mat('Blu notte','152037')
blue=mat('Blu pastello','88ACC2')
teal=mat('Turchese','22AAA5')
glass=mat('Specchio fumé','8CB9CF',.24,.27)
gleam=mat('Riflesso','CEE4DD')
ivory=mat('Avorio','FFE8BC')
cream=mat('Panna','FFF3D0')
gold=mat('Giallo sole','F3B742')
vermilion=mat('Rosso corallo','EF362B')
apricot=mat('Filetto salmone','FF9870')
burg=mat('Bordeaux','7F3038')
chrome=mat('Alluminio','AFBBC6',.55,.27)
silver=mat('Bordo lucido','E5DCBF',.3,.32)
wood=mat('Noce','845342')
skin=mat('Incarnato rame','BC7958')
skinlit=mat('Luce incarnato','D49A72')
hair=mat('Capelli prugna','532F3D')
sage=mat('Verde foglia','56846C')
sage2=mat('Foglia salvia','83A17D')
sage3=mat('Verde ombra','345F58')
tile1=mat('Ceramica bianca','FAFAF7')
tile2=mat('Ceramica nera','17171C')
wall=mat('Intonaco ambra','EFAD60')
cache={}
def cached_geo(identifier, build):
    if identifier not in cache:
        cache[identifier]=build()
    return cache[identifier]
def instance(name, mesh, location, material, parent=None, rotation=(0,0,0)):
    obj=bpy.data.objects.new(name,mesh)
    collection.objects.link(obj)
    obj.parent=parent
    obj.location=location
    obj.rotation_euler=rotation
    if not mesh.materials: mesh.materials.append(material)
    obj.material_slots[0].link='OBJECT'
    obj.material_slots[0].material=material
    return obj
def anchor(name, loc, angle=0, parent=None):
    o=bpy.data.objects.new(name,None)
    collection.objects.link(o);o.parent=parent;o.location=loc;o.rotation_euler.z=angle
    return o
def box(name,loc,size,m,p=None,bevel=.025,rot=(0,0,0)):
    dims=tuple(round(float(n),4) for n in size)
    def build():
        bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
        for v in bm.verts:
            for i,n in enumerate(dims): v.co[i]*=n
        if bevel:
            bmesh.ops.bevel(bm,geom=list(bm.edges),offset=min(bevel,min(dims)*.3),segments=1,affect='EDGES')
        me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free()
        return me
    return instance(name,cached_geo(('b',dims,bevel),build),loc,m,p,rot)
def cyl(name,loc,r,h,m,p=None,n=20,rot=(0,0,0),r2=None,scale=None):
    r2=r if r2 is None else r2
    def build():
        bm=bmesh.new()
        bmesh.ops.create_cone(bm,cap_ends=True,cap_tris=False,segments=n,radius1=r,radius2=r2,depth=h)
        me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();return me
    obj=instance(name,cached_geo(('c',r,h,r2,n),build),loc,m,p,rot)
    if scale: obj.scale=scale
    return obj
def strut(name,start,end,r,m,p=None,n=10):
    a,b=Vector(start),Vector(end)
    obj=cyl(name,tuple((a+b)/2),r,(a-b).length,m,p,n)
    obj.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
    return obj
def line(name,points,r,m,p=None):
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.resolution_u=1;c.bevel_depth=r;c.bevel_resolution=1
    s=c.splines.new('POLY');s.points.add(len(points)-1)
    for k,v in zip(s.points,points): k.co=(*v,1)
    o=bpy.data.objects.new(name,c);collection.objects.link(o);o.parent=p;c.materials.append(m)
    return o
def shape(name,verts,m,p=None):
    me=bpy.data.meshes.new(name);me.from_pydata(verts,[],[list(range(len(verts)))]);me.update()
    return instance(name,me,(0,0,0),m,p)
group('01 • Architettura e pavimento')
box('Sfondo del diorama',(0,0,-.55),(200,200,.22),ink)
xback=5.9;yback=4.8;yfront=-5.85;slope=.265
xf=xback+(yback-yfront)*slope
def outerx(y): return xback+(yback-y)*slope
floor_poly=[(-xf,yfront),(xf,yfront),(xback,yback),(-xback,yback)]
for lo,hi,m in [(-.37,-.28,navy),(-.28,-.19,gold),(-.19,.01,ink)]:
    for a,b in zip(floor_poly, floor_poly[1:]+floor_poly[:1]):
        shape('Bordo piattaforma',[(a[0],a[1],lo),(b[0],b[1],lo),(b[0],b[1],hi),(a[0],a[1],hi)],m)
shape('Fughe',[(x,y,.011) for x,y in floor_poly],silver)
def clip(poly, side):
    def val(v):return outerx(v[1])-side*v[0]
    out=[]
    for a,b in zip(poly,poly[1:]+poly[:1]):
        fa,fb=val(a),val(b)
        if fa>=0:out.append(a)
        if (fa>=0)!=(fb>=0):
            ratio=fa/(fa-fb)
            out.append((a[0]+(b[0]-a[0])*ratio,a[1]+(b[1]-a[1])*ratio))
    return out
for i in range(-10,10):
    for j in range(10):
        x0=i*1.12+.011;x1=(i+1)*1.12-.011;y0=yfront+j*1.12+.011;y1=min(yback-.01,yfront+(j+1)*1.12-.011)
        if y1<=y0:continue
        points=clip(clip([(x0,y0),(x1,y0),(x1,y1),(x0,y1)],1),-1)
        if len(points)>2:shape('Piastrella',[(x,y,.017) for x,y in points],tile1 if (i+j)%2 else tile2)
for side in [-1,1]:
    # Station local +x follows the wall. Local -y points into the room.
    direction=Vector((side*(xback-xf),yback-yfront))
    angle=math.atan2(direction.y,direction.x)
    if side==1:angle+=math.pi
    parent=anchor('Parete laterale',((xback+xf)/2*side,(yfront+yback)/2,0),angle)
    length=direction.length
    for z,h,d,m in [(1.98,3.98,.16,wall),(.78,1.56,.19,teal),(.13,.25,.23,ink),(1.49,.12,.25,ink),(1.6,.055,.22,gold),(3.96,.14,.29,ink),(3.82,.11,.25,ivory)]:
        box('Pannello',(0,0,z),(length,d,h),m,parent)
    for ix in range(-4,5):
        box('Ribattuta',(ix*1.17,-.108,.79),(.035,.045,1.18),blue,parent)
back=anchor('Parete di fondo',(0,yback,0))
for z,h,d,m in [(2.25,4.52,.17,wall),(.78,1.56,.21,teal),(.14,.28,.25,ink),(1.49,.13,.28,ink),(1.60,.045,.24,gold),(4.5,.15,.3,ink),(4.37,.13,.23,ivory)]:
    box('Boiserie',(0,0,z),(xback*2+.18,d,h),m,back)
for ix in range(-6,7):
    box('Listello',(ix*.92,-.118,.78),(.04,.04,1.2),blue,back)
for ix in range(-14,15):
    box('Righe tappezzeria',(ix*.39,-.089,3.02),(.027,.009,2.77),ivory,back,0)
group('02  Parete attrezzata e specchi')
# A small wall clock sits between two independently mounted product shelves.
clock=anchor('Orologio da salone',(0,-.17,3.37),parent=back)
cyl('Cassa rotonda',(0,0,0),.43,.14,ink,clock,40,(math.pi/2,0,0))
cyl('Ghiera in ottone',(0,-.09,0),.415,.055,gold,clock,40,(math.pi/2,0,0))
cyl('Quadrante avorio',(0,-.128,0),.368,.036,cream,clock,40,(math.pi/2,0,0))
for j in range(12):
    a=j*math.tau/12
    box('Tacca orologio',(.314*math.sin(a),-.154,.314*math.cos(a)),(.019,.017,.058 if j%3==0 else .03),ink,clock,.003,(0,a,0))
strut('Lancetta ore',(0,-.174,0),(-.138,-.174,.102),.022,ink,clock)
strut('Lancetta minuti',(0,-.18,0),(.18,-.18,.18),.013,burg,clock)
cyl('Perno delle lancette',(0,-.19,0),.032,.018,gold,clock,12,(math.pi/2,0,0))

def bottle(p,x,y,z,h,m,index):
    r=.085+(index%3)*.011
    cyl('Flacone',(x,y,z+h*.38),r,h*.76,m,p,10)
    cyl('Spalla',(x,y,z+h*.81),r,h*.13,m,p,10,r2=r*.51)
    cyl('Tappo',(x,y,z+h*.94),r*.57,h*.19,ink if index%3 else ivory,p,10)
    cyl('Etichetta',(x,y,z+h*.36),r+.004,h*.20,cream,p,10)
for side in (-1,1):
    shelf=anchor('Mensola prodotti',(side*1.72,-.16,2.77),parent=back)
    box('Ripiano in noce',(0,-.15,0),(1.72,.37,.09),wood,shelf,.035)
    for xx in (-.58,.58):
        strut('Staffa in ottone',(xx,0,-.24),(xx,-.26,-.04),.028,gold,shelf)
    for j in range(5):
        bottle(shelf,-.60+j*.28,-.16,.045,[.38,.47,.29,.46,.36][j],
               [teal,burg,blue,apricot,gold][(j+(1 if side>0 else 0))%5],j)

def station(name,loc,yaw,width=2.06, bulbs=True):
    p=anchor(name,loc,yaw)
    for y,z,w,h,m in [(0,2.55,width,1.86,ink),(-.06,2.55,width-.1,1.75,gold),(-.1,2.55,width-.23,1.63,navy),(-.13,2.55,width-.29,1.54,glass)]:
        box('Cornice dello specchio',(0,y,z),(w,.1,h),m,p,.05)
    for a,dx in [(-.48,.14),(-.23,.045)]:
        shape('Luce sul vetro',[(a,-.188,1.84),(a+dx,-.188,1.84),(a+.67+dx,-.188,3.25),(a+.67,-.188,3.25)],gleam,p)
    if bulbs:
        for s in [-1,1]:
            for j in range(5):
                cyl('Luce da trucco',(s*(width/2-.055),-.086,1.88+j*.33),.064,.08,cream,p,12,(math.pi/2,0,0))
    box('Cassettiera pensile',(0,-.18,1.18),(width,.47,.42),ink,p,.045)
    box('Mensola',(0,-.24,1.411),(width+.12,.64,.095),ivory,p)
    for s in [-1,1]:
        box('Cassetto',(s*(width*.246),-.425,1.18),(width*.47,.055,.30),teal,p)
        box('Maniglia',(s*(width*.246),-.48,1.23),(.22,.075,.045),gold,p)
    for j in range(3):
        bottle(p,-.66+j*.20,-.26,1.47,.31+(j%2)*.12,[burg,teal,gold][j],j)
    cyl('Barattolo',(width*.31,-.23,1.61),.13,.30,blue,p,12)
    for j in range(3):
        strut('Pettine',(width*.31+(j-1)*.025,-.23,1.62),(width*.31+(j-1)*.10,-.23,1.96+(j%2)*.04),.019,ink,p)
    return p
for s in [-1,1]:
    station('Specchio posteriore',(s*4.29,4.63,0),0,2.34)
    for y in [2,-.8,-3.65]:
        rr=math.atan2(1,-s*slope) if s==-1 else math.atan2(-1,s*slope)
        station('Postazione laterale',(s*(outerx(y)-.15),y,0),rr,2.05)
group('03 • Otto poltrone idrauliche')
seats=[]
def chair(idx,x,y,side):
    # Local -Y is the direction a seated visitor faces.
    yaw=side*.98
    p=anchor('Poltrona %02d'%idx,(x,y,0),yaw)
    cyl('Piede antiscivolo',(0,0,.065),.57,.10,ink,p,24)
    cyl('Base cromata',(0,0,.132),.55,.12,chrome,p,24,r2=.46)
    cyl('Filetto piede',(0,0,.186),.44,.05,silver,p,24,r2=.39)
    cyl('Pistone',(0,0,.40),.15,.42,navy,p,16)
    cyl('Stelo',(0,0,.55),.105,.28,chrome,p,16)
    box('Sottoscocca',(0,0,.68),(1,.81,.2),ink,p,.07)
    box('Piping della seduta',(0,-.04,.78),(1.03,.86,.12),apricot,p,.06)
    box('Seduta imbottita',(0,-.04,.854),(1.03,.86,.15),vermilion,p,.08)
    for xx in [-.49,.49]:
        strut('Supporto cromato',(xx,.26,.87),(xx,.26,1.22),.043,chrome,p)
        strut('Bracciolo cromato',(xx,-.37,.88),(xx,-.35,1.15),.049,chrome,p)
        box('Bracciolo',(xx,-.037,1.2),(.16,.78,.105),burg,p,.065)
        box('Imbottitura del bracciolo',(xx,-.037,1.24),(.161,.77,.08),apricot,p,.05)
    for xx in [-.29,.29]:
        strut('Stelo schienale',(xx,.32,.72),(xx,.44,1.47),.048,chrome,p)
    box('Scocca schienale',(0,.43,1.33),(1,.20,.88),burg,p,.10,(-.13,0,0))
    box('Schienale',(0,.345,1.35),(.94,.16,.79),vermilion,p,.08,(-.13,0,0))
    for xx in [-.34,-.165,0,.165,.34]:
        box('Cucitura',(xx,.25,1.32),(.013,.013,.48),apricot,p,.006,(-.13,0,0))
    for xx in [-.26,.26]:
        strut('Sostegno poggiapiedi',(xx,-.34,.66),(xx,-.90,.34),.043,chrome,p)
    box('Poggiapiedi',(0,-.96,.34),(.78,.32,.075),ink,p)
    for j in range(3):
        box('Gomma',(0,-.85-j*.088,.384),(.73,.028,.022),chrome,p,.006)
    seats.append((idx,p,side))
for s in (-1,1):
    for j,(xx,yy) in enumerate([(3.86,3.35),(4.46,1.03),(4.98,-1.47),(5.56,-3.99)]):
        chair((1 if s==-1 else 5)+j,s*xx,yy,-s)
def hood_dryer(chair_root, number):
    stand=anchor('Casco permanente %d'%number,(0,0,0),parent=chair_root)
    cyl('Base del casco',(0,.92,.09),.32,.11,ink,stand,24,r2=.26)
    strut('Colonna telescopica',(0,.92,.14),(0,.92,2.31),.058,chrome,stand,14)
    cyl('Manicotto registro',(0,.92,1.51),.082,.22,teal,stand,16)
    box('Comandi del casco',(.07,.88,1.87),(.21,.17,.33),ivory,stand,.04)
    cyl('Rotella del timer',(.07,.78,1.90),.068,.048,burg,stand,14,(math.pi/2,0,0))
    strut('Braccio regolabile',(0,.92,2.24),(0,.58,2.71),.054,chrome,stand,14)
    cyl('Snodo a frizione',(0,.60,2.69),.109,.25,ink,stand,16,(0,math.pi/2,0))
    cap=anchor('Campana basculante',(0,.19,2.42),parent=stand)
    cap.rotation_euler.x=-.48
    # Open bell with a rolled edge and a continuous dark inside lining.
    profile=[(.49,0),(.52,.055),(.512,.15),(.472,.29),(.401,.42),(.292,.51),(.155,.56),(.035,.57),
             (.035,.53),(.15,.52),(.27,.47),(.375,.38),(.442,.26),(.477,.14),(.48,.06)]
    verts=[];faces=[];rings=32
    for radius,z in profile:
        verts.extend([(radius*math.cos(k*math.tau/rings),radius*math.sin(k*math.tau/rings),z) for k in range(rings)])
    for j in range(len(profile)):
        next_ring=(j+1)%len(profile)
        for k in range(rings):
            k1=(k+1)%rings
            faces.append((j*rings+k,j*rings+k1,next_ring*rings+k1,next_ring*rings+k))
    me=bpy.data.meshes.new('Calotta cava');me.from_pydata(verts,[],faces);me.update()
    shell=instance('Calotta smaltata',me,(0,0,0),teal,cap)
    me.materials.append(silver);me.materials.append(navy)
    for poly in me.polygons:
        ring=poly.index//rings
        poly.material_index=1 if ring in (0,1,14) else 2 if ring>=7 else 0
        poly.use_smooth=True
    cyl('Copertura motore',(0,0,.555),.176,.075,ivory,cap,24,r2=.146)
    for k in range(8):
        a=k*math.tau/8
        line('Feritoia di aerazione',[(r*math.cos(a),r*math.sin(a),z) for r,z in [(.40,.426),(.354,.474),(.311,.499)]],.013,ink,cap)
for idx,chair_root,side in seats:
    if idx in (1,5):
        hood_dryer(chair_root,idx)
group('04 • Banco radio e tessili')
for z,w,h,m in [(.028,2.69,1.90,ink),(.038,2.64,1.85,gold),(.048,2.56,1.77,burg),(.056,2.39,1.61,vermilion)]:
    cyl('Tappeto ovale',(0,-.23,z),1,.009,m,n=72,scale=(w,h,1))
for j in range(15):
    for s in [-1,1]:
        xx=-1.52+j*.218
        yy=-.23+s*1.68*math.sqrt(max(0,1-(xx/2.5)**2))
        box('Tessitura',(xx,yy,.061),(.062,.066,.007),gold,bevel=0)
group('05 • Parrucchiera e attrezzi')
stylist=anchor('Mirella si prepara',(2.49,3.64,.027),-.26)
for s in [-1,1]:
    box('Scarpa',(.17*s,-.073,.144),(.30,.46,.23),navy,stylist,.07)
    box('Suola',(.17*s,-.079,.062),(.32,.47,.07),ivory,stylist,.022)
    box('Pantalone',(.16*s,.01,.58),(.27,.31,.76),ink,stylist,.05, (s*.04,0,0))
    box('Risvolto',(.17*s,0,.285),(.29,.335,.12),blue,stylist,.025)
box('Corpetto',(0,0,1.32),(.64,.39,.66),cream,stylist,.065)
box('Grembiule',(0,-.216,1.25),(.48,.04,.68),vermilion,stylist)
for s in [-1,1]:
    box('Bretella',(.142*s,-.20,1.58),(.075,.055,.25),vermilion,stylist,.016)
box('Tasca',(0,-.25,1.22),(.26,.035,.16),burg,stylist)
for x in [-.058,.01,.063]:
    box('Pettine nella tasca',(x,-.266,1.32),(.022,.012,.12),ink,stylist,0,(0,.15,0))
box('Gonna grembiule',(0,-.048,.99),(.58,.42,.25),vermilion,stylist,.04)
box('Collo',(0,0,1.70),(.23,.25,.23),skin,stylist)
box('Viso',(0,-.024,1.947),(.51,.42,.52),skinlit,stylist,.08)
box('Nuca',(0,.094,2.0),(.56,.32,.49),hair,stylist,.085)
box('Capelli',(0,-.018,2.176),(.55,.44,.17),hair,stylist,.07)
for s in [-1,1]:
    box('Tempia',(s*.24,-.11,2.08),(.10,.24,.23),hair,stylist,.04)
    box('Orecchino',(s*.263,-.075,1.894),(.064,.093,.083),gold,stylist,.02)
    box('Occhio',(s*.103,-.24,1.968),(.046,.025,.054),navy,stylist,.005)
box('Naso',(0,-.248,1.92),(.069,.07,.07),skin,stylist)
box('Labbra',(.014,-.24,1.853),(.110,.025,.029),burg,stylist,.005)
box('Frangia',(-.12,-.226,2.09),(.29,.09,.16),hair,stylist,.05,(0,-.22,0))
box('Foulard',(0,.048,2.206),(.51,.43,.09),vermilion,stylist,.038)
box('Chignon',(.10,.16,2.335),(.34,.32,.31),hair,stylist,.105)
for s,elbow,hand in [(-1,(-.48,-.10,1.26),(-.56,-.30,1.55)),(1,(.47,-.15,1.29),(.34,-.42,1.30))]:
    strut('Manica',(s*.265,0,1.57),elbow,.132,cream,stylist,8)
    strut('Avambraccio',elbow,hand,.085,skinlit,stylist,8)
    box('Mano',hand,(.16,.145,.16),skinlit,stylist,.05)
dryer=anchor('Phon portatile',(-.55,-.33,1.69),-.55,stylist)
box('Impugnatura del phon',(0,0,-.014),(.12,.15,.32),navy,dryer,.04,(0,-.15,0))
cyl('Corpo del phon',(-.03,0,.175),.157,.39,vermilion,dryer,14,(0,math.pi/2,0),r2=.115)
cyl('Griglia phon',(-.238,0,.175),.142,.042,ink,dryer,14,(0,math.pi/2,0))
cyl('Beccuccio',(.208,0,.175),.12,.13,navy,dryer,12,(0,math.pi/2,0),r2=.075)
line('Cavo phon',[(-.53,-.34,1.59),(-.61,-.37,1.08),(-.68,-.24,.45),(-.71,-.25,.04),(-.83,-.13,.034),(-.91,.37,.033),(-1.3,.60,.033)],.015,navy,stylist)
cart=anchor('Carrello porta attrezzi',(1.43,3.83,.04),-.13)
for s in [-1,1]:
    for t in [-1,1]:
        cyl('Ruota',(s*.32,t*.23,.105),.085,.08,navy,cart,10,(0,math.pi/2,0))
        strut('Montante',(s*.32,t*.23,.14),(s*.32,t*.23,1.04),.025,chrome,cart)
for j in range(3):
    box('Ripiano carrello',(0,0,.30+j*.34),(.76,.54,.07),teal,cart)
    box('Bordo',(0,.26,.33+j*.34),(.76,.035,.10),ink,cart)
for j in range(3):
    bottle(cart,-.22+j*.18,0,1.023,.28+j*.044,[gold,vermilion,teal][j],j)
group('06 • Dettagli del salone')
def plant(loc,size=1):
    p=anchor('Pianta da interno',loc)
    p.scale=(size,)*3
    cyl('Sottovaso',(0,0,.08),.36,.1,burg,p,12)
    cyl('Vaso in terracotta',(0,0,.32),.25,.48,vermilion,p,12,r2=.37)
    cyl('Bordatura vaso',(0,0,.55),.38,.10,apricot,p,12)
    cyl('Terriccio',(0,0,.604),.335,.016,wood,p,12)
    for j in range(16):
        a=j*2.39; radial=.33+(j%4)*.08; h=.71+(j%5)*.136
        base=Vector((0,0,.59)); end=Vector((math.cos(a)*radial,math.sin(a)*radial,h+.37))
        mid=(base+end)/2+Vector((0,0,.14))
        wide=Vector((-math.sin(a)*.10,math.cos(a)*.10,0))
        leafmat=[sage,sage2,sage3][j%3]
        shape('Foglia',[base,mid+wide,end,mid-wide],leafmat,p)
plant((-6.96,-4.85,.02),1.15);plant((7.02,-4.8,.02),1.05);plant((-2.67,3.87,.02),.86)
# Low waiting bench, folded fresh towels and a short stack of salon magazines.
bench=anchor('Panca',(0,4.07,0))
for s in [-1,1]:
    box('Piede della panca',(s*.98,0,.25),(.12,.44,.44),wood,bench)
box('Imbottitura panca',(0,0,.53),(2.21,.65,.20),teal,bench,.08)
for j in range(3):
    box('Asciugamano',(-.60,0,.67+j*.068),(.54,.42,.063),[cream,ivory,cream][j],bench,.023)
for j in range(3):
    box('Rivista',(.57,-.03,.65+j*.033),(.45,.32,.025),[gold,blue,vermilion][j],bench,.005,(0,0,j*.10))
# Big industrial pendant lights with flattened, angled coffered shades.
for s in [-1,1]:
    x=3.12*s
    strut('Braccio lampada',(x,4.7,4.34),(x,4.08,4.34),.035,ink)
    strut('Filo lampada',(x,4.08,4.34),(x,4.08,3.83),.016,ink)
    cyl('Copertura smaltata',(x,4.08,3.73),.31,.23,vermilion,n=22,r2=.095)
    cyl('Interno lampada',(x,4.08,3.61),.288,.018,cream,n=22)
# Two miniature vinyl records flank the clock above the product shelves.
for side in (-1, 1):
    disc=anchor('Vinile da parete',(side*1.72,-.16,3.69),parent=back)
    cyl('Disco inciso',(0,0,0),.32,.055,navy,disc,40,(math.pi/2,0,0))
    for radius in (.214,.252,.285):
        groove=[(radius*math.cos(t*.06),-.033,radius*math.sin(t*.06)) for t in range(10,26)]
        line('Riflesso del solco',groove,.006,blue,disc)
    cyl('Etichetta del vinile',(0,-.035,0),.116,.016,vermilion if side<0 else teal,disc,24,(math.pi/2,0,0))
    cyl('Foro centrale',(0,-.048,0),.018,.012,ink,disc,12,(math.pi/2,0,0))
# Fresh trailing foliage spills from both ends of the wall shelves.
for side in (-1,1):
    pot=anchor('Pianta ricadente',(side*2.52,4.46,2.82))
    cyl('Vasetto in ceramica',(0,0,.115),.09,.23,ivory,pot,12,r2=.135)
    path=[(0,0,.24),(.08*side,-.11,.28),(.14*side,-.20,.12),(.13*side,-.22,-.13),(.19*side,-.22,-.29)]
    line('Tralcio ricadente',path,.013,sage3,pot)
    for j in range(6):
        x=side*.14;y=-.22;z=.19-j*.078;d=.105*(-1 if j%2 else 1)
        shape('Foglia del tralcio',[(x,y,z),(x+d*.80,y-.014,z+.017),(x+d*1.32,y-.026,z-.057),(x+d*.42,y-.021,z-.064)],sage if j%2 else sage3,pot)
group('07 • Inquadratura e luci')
cam_data=bpy.data.cameras.new('Camera ortografica');cam=bpy.data.objects.new('Vista intero salone',cam_data);collection.objects.link(cam)
target=Vector((0,-.38,1.61));cam.location=(0,-20,15.10);cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
cam_data.type='ORTHO';cam_data.ortho_scale=18.40;scene.camera=cam
def area(name,loc,destination,power,size,color):
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.shape='DISK';d.size=size;d.color=color
    o=bpy.data.objects.new(name,d);collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(destination)-o.location).to_track_quat('-Z','Y').to_euler()
area('Luce dalla vetrina',(-4.3,-7,11),(0,0,0),1650,9,(1,.89,.73))
area('Luce diffusa sul fondo',(4,1,9),(0,1,0),1080,6,(.79,.88,1))
area('Luce sul banco',(0,-3,7),(0,4.5,2),450,5,(1,.91,.75))
world=bpy.data.worlds.new('Ambiente');world.use_nodes=True
world.node_tree.nodes['Background'].inputs[0].default_value=(.51,.59,.78,1)
world.node_tree.nodes['Background'].inputs[1].default_value=.45
scene.world=world
scene.render.engine='CYCLES';scene.cycles.samples=10;scene.cycles.use_denoising=True
scene.cycles.max_bounces=4;scene.cycles.diffuse_bounces=2;scene.cycles.glossy_bounces=2
scene.render.resolution_x=1440;scene.render.resolution_y=890;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='WEBP';scene.render.image_settings.quality=93
scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
scene.render.filepath='//../dist/assets/salone.webp'
scene.render.threads_mode='FIXED';scene.render.threads=6
for screen in bpy.data.screens:
    for a in screen.areas:
        if a.type=='VIEW_3D':a.spaces.active.region_3d.view_perspective='CAMERA'
bpy.context.view_layer.update()
def project(point):
    pos=world_to_camera_view(scene,cam,point)
    return [round(pos.x,6),round(1-pos.y,6)]
positions=[]
for idx,p,side in seats:
    pt=p.matrix_world @ Vector((0,-.01,.935))
    head=p.matrix_world @ Vector((0,-.01,2.24))
    positions.append({'id':idx,'seat':project(pt),'head':project(head),'facing':'right' if side>0 else 'left'})
(assets/'sedute.json').write_text(json.dumps({'width':1440,'height':890,'seats':positions},indent=2),encoding='utf-8')
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(scene_dir/'Salone-Mirella.blend'),compress=True)
scene.render.filepath=str(assets/'salone.webp')
bpy.ops.render.render(write_still=True)

# Put the front armrests back over the visitor, using the exact same lit pixels.
import numpy as np
def silhouette(points):
    pts=sorted(set(points))
    def cross(a,b,c):
        return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    def half(seq):
        edge=[]
        for v in seq:
            while len(edge)>1 and cross(edge[-2],edge[-1],v)<=0:edge.pop()
            edge.append(v)
        return edge
    return half(pts)[:-1]+half(reversed(pts))[:-1]
src=bpy.data.images.load(str(assets/'salone.webp'))
w,h=src.size[:]
rgb=np.empty(w*h*4,dtype=np.float32);src.pixels.foreach_get(rgb)
rgb=rgb.reshape(h,w,4)
mask=np.zeros((h,w),np.float32)
for idx,p,side in seats:
    for arm in p.children:
        if arm.location.x*side>=0 or not arm.name.startswith(('Supporto cromato','Bracciolo cromato','Bracciolo.','Bracciolo','Imbottitura del bracciolo')):continue
        poly=[]
        for vert in arm.data.vertices:
            pt=world_to_camera_view(scene,cam,arm.matrix_world @ vert.co)
            poly.append((pt.x*w,pt.y*h))
        hull=silhouette(poly)
        x0=max(0,int(min(pt[0] for pt in hull)));x1=min(w,math.ceil(max(pt[0] for pt in hull)))
        y0=max(0,int(min(pt[1] for pt in hull)));y1=min(h,math.ceil(max(pt[1] for pt in hull)))
        xx,yy=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5)
        distances=[]
        for (xa,ya),(xb,yb) in zip(hull,hull[1:]+hull[:1]):
            length=math.hypot(xb-xa,yb-ya)
            distances.append(((xb-xa)*(yy-ya)-(yb-ya)*(xx-xa))/length)
        mask[y0:y1,x0:x1]=np.maximum(mask[y0:y1,x0:x1],np.clip(np.min(distances,axis=0)+.5,0,1))
rgb[:,:,3]=mask
rgb[mask==0,:3]=0
front=bpy.data.images.new('Braccioli anteriori',w,h,alpha=True)
front.pixels.foreach_set(rgb.ravel());front.file_format='PNG';front.filepath_raw=str(assets/'braccioli.png');front.save()
