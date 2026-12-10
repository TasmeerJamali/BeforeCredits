"""Regenerate the original silent test clip and browser icons. Requires Pillow and FFmpeg with libvpx."""
import argparse
import io
import subprocess
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

parser = argparse.ArgumentParser()
parser.add_argument("--ffmpeg", default="ffmpeg")
args = parser.parse_args()
dest = Path(__file__).resolve().parents[1] / "browser"
for size in (16, 48, 128):
    image = Image.new("RGBA", (256, 256))
    pen = ImageDraw.Draw(image)
    pen.rounded_rectangle((4, 4, 252, 252), radius=48, fill="#18201a")
    pen.rounded_rectangle((41, 91, 215, 193), radius=13, fill="#c9ea83")
    pen.polygon([(39, 69), (202, 34), (211, 66), (47, 101)], fill="#c9ea83")
    for x in (73, 111, 149):
        y = 63 - (x - 40) * .215
        pen.polygon([(x, y), (x+11, y-2), (x+27, y+26), (x+16,y+28)], fill="#18201a")
    pen.line((64, 143, 190, 143), fill="#18201a", width=8)
    image.resize((size, size), Image.Resampling.LANCZOS).save(dest / f"icon{size}.png")

def font(size):
    for family in ("segoeuib.ttf", "DejaVuSans-Bold.ttf"):
        try:
            return ImageFont.truetype(family, size)
        except OSError:
            pass
    return ImageFont.load_default(size=size)

# An original coast-train animation. The harmless surprise starts at 17s,
# beyond the guard's 15s preview window when played from the beginning.
width, height, fps = 704, 374, 12
sky = Image.new("RGB", (width, height))
horizon = ImageDraw.Draw(sky)
for y in range(height):
    f = min(1, y / 211)
    rgb = tuple(round(a + (b-a)*f) for a,b in zip((97,102,156),(255,193,140)))
    horizon.line((0,y,width,y),fill=rgb)
horizon.ellipse((480,80,568,168),fill="#ffdda2")
for level, shade, amp in [(165,"#a98290",24),(181,"#7f778b",19)]:
    ridge=[(x,int(level+amp*math.sin(x/67+level)+6*math.sin(x/18))) for x in range(-2,width+3,3)]
    horizon.polygon([(0,height),*ridge,(width,height)],fill=shade)
horizon.rectangle((0,207,width,284),fill="#698c99")
for i in range(28):
    y=210+(i*7)%57; x=(i*119)%width
    horizon.line((x,y,x+(i*41)%83+12,y),fill="#b8abb0",width=1)
frames=io.BytesIO()
for index in range(18*fps):
    img=sky.copy()
    d=ImageDraw.Draw(img)
    d.rectangle((0,280,width,height),fill="#273a47")
    for k in range(8):
        x=(k*119-index*2)%900-120
        d.polygon([(x,278),(x+7,278),(x+4,366),(x-5,366)],fill="#495562")
    d.line((0,283,width,283),fill="#c49b89",width=4)
    trainx=int(width- (index/(17*fps))*1200)
    for car in range(3):
        x=trainx+car*137
        d.rounded_rectangle((x,224,x+132,273),radius=8,fill="#e5b856",outline="#593f43",width=3)
        d.rectangle((x+3,257,x+129,267),fill="#c9704e")
        d.line((x+7,228,x+125,228),fill="#f7d491",width=3)
        for w in range(7):
            xx=x+9+17*w
            d.rounded_rectangle((xx,234,xx+12,251),radius=2,fill="#46576b")
            d.line((xx+2,246,xx+8,238),fill="#8d9aa5",width=2)
        for offset in (24,103): d.ellipse((x+offset-6,268,x+offset+6,279),fill="#303744")
    for n in range(4):
        x=(n*261-index*5)%1044-155
        d.line((x,187,x,288),fill="#48505e",width=3)
        d.line((x-12,193,x+14,193),fill="#48505e",width=3)
    d.line((0,191,width,191),fill="#575a69",width=1)
    d.text((22,308),"Coast line",font=font(24),fill="#f1d8ae")
    d.text((23,340),"SOL TAKES   /   CAMERA ROLL",font=font(10),fill="#c2bebb")
    if index >= 17*fps:
        d.rectangle((0,0,width,height),fill="#dfed99")
        d.text((34,88),"Last-second test reveal",font=font(43),fill="#203d32")
        d.text((37,169),"A harmless stand-in for a surprise ending.",font=font(21),fill="#425742")
    img.save(frames,format="JPEG",quality=90)
subprocess.run([args.ffmpeg,"-v","error","-y","-f","image2pipe","-c:v","mjpeg","-framerate",str(fps),"-i","pipe:0","-an","-c:v","libvpx","-pix_fmt","yuv420p","-b:v","360k",str(dest/"practice.webm")],input=frames.getvalue(),check=True)
