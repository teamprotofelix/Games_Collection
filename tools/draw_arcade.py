"""Rasterize the original arcade icon and sprite artwork (requires Pillow)."""
import json
import math
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[1] / 'assets'
INK = '#1b182d'
CELL = 192
FRAMES = 8


def canvas(size):
    image = Image.new('RGBA', (size, size))
    return image, ImageDraw.Draw(image)


def cabinet(d, frame=0):
    d.polygon([(79, 53), (388, 53), (442, 108), (434, 413), (391, 461), (79, 461)],
              fill='#11101b', outline='#09080e', width=15)
    d.rounded_rectangle((67, 48, 383, 463), 51, fill='#ffb65e', outline='#0c0b14', width=17)
    d.rounded_rectangle((84, 67, 366, 171), 29, fill='#ffdb85', outline='#25192c', width=9)
    d.rounded_rectangle((93, 156, 358, 321), 29, fill='#5b4ba1', outline=INK, width=12)
    d.rounded_rectangle((112, 168, 338, 302), 23, fill='#72ecc4', outline='#2c244b', width=9)
    d.rounded_rectangle((127, 182, 327, 208), 12, fill='#c0ffe6')
    blink = 5 if frame == 5 else 25
    for x in (180, 270):
        d.rounded_rectangle((x-11, 234-blink//2, x+11, 234+blink//2), 10, fill=INK)
    d.arc((207, 222, 247, 264), 15, 165, fill=INK, width=6)
    d.rounded_rectangle((81, 319, 369, 383), 18, fill='#ffa478', outline=INK, width=9)
    d.line((151, 350, 148, 316), fill=INK, width=12)
    d.ellipse((131, 294, 164, 327), fill='#ff5e89', outline=INK, width=6)
    for x,c in ((260,'#e8ffad'),(310,'#f76fc1')):
        d.ellipse((x-14, 335, x+14, 359), fill=c, outline=INK, width=5)
    d.rounded_rectangle((177, 402, 276, 434), 10, fill='#6859a0', outline=INK, width=7)
    d.line((203, 418, 250, 418), fill='#b9a9f8', width=5)
    for x in (120, 153, 298, 330):
        d.line((x, 414, x+11, 414), fill='#a76851', width=5)
    d.polygon([(226, 79),(237,105),(266,109),(244,127),(250,150),(226,137),(201,150),
               (206,126),(185,109),(214,105)], fill='#f76ca9', outline=INK, width=5)


def ghost(d, frame):
    t = math.tau * frame / FRAMES
    wave = round(19*math.sin(t))
    d.ellipse((69, 51, 444, 451), fill='#7563c4', outline=INK, width=15)
    d.rounded_rectangle((71, 55, 441, 424), 167, fill='#ddd2ff', outline=INK, width=14)
    points = [(75, 296), (76, 418), (117, 449-wave), (168, 418+wave),
              (224, 459-wave), (277, 419+wave), (329, 455-wave), (383, 416+wave),
              (438, 445-wave), (439, 298)]
    d.polygon(points, fill='#ddd2ff')
    d.line(points, fill=INK, width=14, joint='curve')
    d.arc((110, 88, 406, 335), 193, 294, fill='#fff3ff', width=15)
    d.ellipse((97, 267, 164, 308), fill='#f7a9d5')
    d.ellipse((347, 267, 414, 308), fill='#f7a9d5')
    for x in (180+wave, 320+wave):
        if frame in (3, 4):
            d.line((x-22, 225, x+21, 224), fill=INK, width=13)
        else:
            d.ellipse((x-22, 181, x+23, 247), fill=INK)
            d.ellipse((x-8, 191, x+4, 211), fill='white')
    d.arc((222, 247, 287, 298), 5, 175, fill=INK, width=11)


def token(d, frame, kind):
    t = frame * math.tau / FRAMES
    dx = round(23*math.sin(t))
    if kind == 'coin':
        width = int(55 + 275*abs(math.cos(t/2)))
        d.ellipse((256-width/2, 67, 256+width/2, 447), '#f99d32', outline=INK, width=15)
        d.ellipse((264-width/2, 84, 248+width/2, 426), '#ffcf59', outline='#ffe989', width=11)
        d.polygon(star(256, 252, min(width*.31, 99), min(width*.14, 40)), fill='#b96c2f')
    elif kind == 'dice':
        d.rounded_rectangle((80+dx, 87, 422+dx, 429), 74, fill='#6754ad', outline=INK, width=17)
        d.rounded_rectangle((80+dx, 72, 405+dx, 404), 69, fill='#e0ceff', outline=INK, width=17)
        for x,y in ((167,153),(320,153),(240,232),(167,313),(320,313)):
            d.ellipse((x-20+dx,y-20,x+20+dx,y+20), fill='#5d429c')
    else:
        y = 142+dx
        d.polygon([(81,y+85),(432,y+85),(258,441)], fill='#f6749e', outline=INK, width=13)
        for x in (165, 348):
            d.ellipse((x-97,y-53,x+97,y+136), '#f6749e', outline=INK, width=13)
        d.polygon([(82,y+61),(430,y+61),(257,414)], fill='#f6749e')
        d.arc((99,y-25,240,y+107), 184, 275, fill='#ffd2e5', width=14)
        d.arc((207,y+88,305,y+155), 15, 164, fill=INK, width=10)


def star(x, y, outer, inner):
    return [(x + math.cos(math.pi*i/5-math.pi/2)*r,
             y + math.sin(math.pi*i/5-math.pi/2)*r)
            for i in range(10) for r in [outer if i % 2 == 0 else inner]]


def save_sprites():
    metadata = {}
    for name in ('cabinet','ghost','coin','dice','heart','ship','slime','robot','gamepad','gem'):
        sheet = Image.new('RGBA', (CELL*FRAMES, CELL))
        for frame in range(FRAMES):
            image, draw = canvas(512)
            if name == 'cabinet':
                cabinet(draw, frame)
            elif name == 'ghost':
                ghost(draw, frame)
            elif name in ('coin','dice','heart'):
                token(draw, frame, name)
            else:
                prop(draw, frame, name)
            sheet.paste(image.resize((CELL,CELL), Image.Resampling.LANCZOS), (frame*CELL,0))
        sheet.save(ROOT/'sprites'/f'{name}.webp', lossless=True, method=6)
        metadata[name] = dict(file=f'{name}.webp', frames=FRAMES, width=CELL, height=CELL,
                              pivot=[CELL//2, CELL//2], duration_ms=1000)
    (ROOT/'sprites'/'frames.json').write_text(json.dumps(metadata, indent=2)+'\n')


def prop(d, frame, kind):
    y = round(16*math.sin(frame*math.tau/FRAMES))
    eye = 5 if frame in (4,5) else 24
    if kind == 'gem':
        d.polygon([(109,136+y),(382,136+y),(453,234+y),(256,447+y),(59,234+y)],
                  '#6febd4', outline=INK, width=19)
        d.polygon([(109,148+y),(216,148+y),(157,234+y),(68,234+y)], '#d9fff4')
        d.polygon([(382,148+y),(443,234+y),(256,430+y),(345,235+y)], '#837ce1')
        d.line((157,234+y,345,235+y), fill=INK,width=8)
        d.polygon(star(404,104+y,52,13), '#ffe1a0', outline=INK,width=5)
    elif kind == 'ship':
        d.polygon([(104,205+y),(59,294+y),(183,271+y),(152,335+y),(332,295+y),
                   (445,219+y),(332,169+y),(143,168+y)], '#eb8cd7', outline=INK,width=17)
        d.ellipse((198,120+y,342,223+y), '#a6fce6', outline=INK,width=14)
        d.rounded_rectangle((179,219+y,405,266+y),18, fill='#9c82e4', outline=INK,width=9)
        d.polygon([(125,228+y),(37+frame*5,248+y),(122,265+y)], '#ffbb64', outline=INK,width=7)
    else:
        body = {'slime':'#84ebc3', 'robot':'#99b7ff', 'gamepad':'#ffc780'}[kind]
        radius = 145 if kind == 'slime' else 61 if kind == 'robot' else 104
        if kind == 'robot':
            d.line((254,136,254,67+y), fill=INK,width=12)
            d.ellipse((233,44+y,277,88+y), '#fa8cbc', outline=INK,width=6)
        d.rounded_rectangle((69,131+y,444,397),radius,fill=body,outline=INK,width=17)
        if kind == 'gamepad':
            d.line((110,255,172,255), fill=INK,width=18)
            d.line((141,224,141,286), fill=INK,width=18)
            d.ellipse((338,220,372,254),'#f686b2',outline=INK,width=5)
            d.ellipse((380,252,414,286),'#87eaca',outline=INK,width=5)
        elif kind == 'robot':
            d.rounded_rectangle((118,184+y,397,311),34, fill='#eeecff', outline=INK,width=10)
        else:
            d.arc((110,151+y,410,345), 190, 300, fill='#c9fff1',width=13)
        for x in ((220,290) if kind == 'gamepad' else (188,319)):
            d.ellipse((x-13,251-eye+y//2,x+13,251+eye+y//2), INK)
        d.arc((218,248,294,303),8,170,fill=INK,width=7)


def save_icons():
    image, draw = canvas(512)
    cabinet(draw)
    image.save(ROOT/'icons'/'arcade-cabinet.webp', lossless=True, method=6)
    for size, name in [(192,'icon-192'), (512,'icon-512'), (180,'apple-touch-icon'), (64,'favicon')]:
        image.resize((size,size), Image.Resampling.LANCZOS).save(ROOT/f'{name}.png')
    maskable = Image.new('RGBA', (512,512), '#ddd1ff')
    maskable.alpha_composite(image.resize((350,350), Image.Resampling.LANCZOS),(81,81))
    for size in (192,512):
        maskable.convert('RGB').resize((size,size), Image.Resampling.LANCZOS).save(ROOT/f'icon-maskable-{size}.png')


def save_dojo_art():
    rng = Random(411)
    width, height = 1440, 720
    paper = Image.effect_noise((width,height), 18).convert('L')
    paper = ImageOps.colorize(paper, '#c1b8a3', '#fff8e8').convert('RGBA')
    for level in range(4):
        ridge = Image.new('RGBA',paper.size)
        draw = ImageDraw.Draw(ridge)
        base = 310 + level*71
        ys = [base-rng.randrange(65,175) for _ in range(21)]
        points = [(x,base + math.sin(x*.004+level)*64 +
                   (ys[min(x//72,19)]-base)*.60 + rng.randrange(-12,13)) for x in range(0,width+1,4)]
        draw.polygon(points+[(width,height),(0,height)],fill=(35,40,34,41+level*13))
        paper.alpha_composite(ridge.filter(ImageFilter.GaussianBlur(5-level)))
    bamboo = ImageDraw.Draw(paper, 'RGBA')
    for index in range(19):
        x = rng.choice([rng.randrange(-60,315),rng.randrange(1190,1500)])
        top = rng.randrange(0,400)
        lean = rng.randrange(-155,75)
        shade = rng.randrange(55,140)
        bamboo.line((x,720,x+lean,top),fill=(shade,shade+2,shade,145),width=rng.randrange(3,9))
        for y in range(top+12,685,43):
            xx = x+lean*(720-y)/(720-top)
            for _ in range(3):
                reach = rng.choice([-1,1])*rng.randrange(14,48)
                bamboo.polygon([(xx,y),(xx+reach*.6,y-19),(xx+reach,y-11),(xx+reach*.55,y-8)],
                               fill=(shade,shade+2,shade,133))
    paper.convert('RGB').save(ROOT/'ink-dojo'/'mountains.webp',quality=85,method=6)
    ink, draw = canvas(512)
    draw.arc((41,62,470,443),206,344,fill=(35,32,29,235),width=35)
    for _ in range(200):
        a = rng.uniform(3.55,5.98)
        radius = rng.uniform(172,244)
        x=256+radius*math.cos(a)
        y=261+radius*.88*math.sin(a)
        s=rng.uniform(1,6)
        draw.ellipse((x-s,y-s,x+s,y+s),fill=(25,23,22,rng.randrange(25,175)))
    ink.save(ROOT/'ink-dojo'/'brush.webp',quality=87,method=6)


if __name__ == '__main__':
    save_icons()
    save_sprites()
    save_dojo_art()
