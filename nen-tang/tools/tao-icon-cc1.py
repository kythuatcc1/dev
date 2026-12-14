# Cắt biểu tượng tòa nhà từ logo CC1 thật (nen-tang/css/img/cc1-logo-goc.png) làm favicon web và icon .exe.
# Không vẽ lại logo: chỉ cắt, đặt giữa ô vuông trắng bo góc, thu nhỏ nhiều cỡ.
# Dùng: python3 nen-tang/tools/tao-icon-cc1.py   (cần Pillow)
import os
from PIL import Image, ImageDraw

GOC = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
logo = Image.open(os.path.join(GOC, 'nen-tang', 'css', 'img', 'cc1-logo-goc.png')).convert('RGB')   # logo nền trắng
w, h = logo.size
muc = logo.point(lambda v: 255 if v < 200 else 0).convert('L').point(lambda v: 255 if v > 0 else 0)  # điểm có màu (không trắng)
# biểu tượng tòa nhà = cụm điểm màu bên trái, trước khoảng trắng dọc đầu tiên (rộng ≥ 30 px)
cot = [any(muc.getpixel((x, y)) for y in range(0, h, 2)) for x in range(w)]
x0 = cot.index(True)
x1 = x0
while x1 < w and (cot[x1] or any(cot[x1:x1 + 30])):
    x1 += 1
hop = muc.crop((x0, 0, x1, h)).getbbox()
bieu_tuong = logo.crop((x0 + hop[0], hop[1], x0 + hop[2], hop[3]))

N = 1024
nen = Image.new('RGBA', (N, N), (0, 0, 0, 0))
ImageDraw.Draw(nen).rounded_rectangle((16, 16, N - 16, N - 16), radius=180, fill=(255, 255, 255, 255))
le = 120
tl = min((N - 2 * le) / bieu_tuong.width, (N - 2 * le) / bieu_tuong.height)
bt = bieu_tuong.resize((round(bieu_tuong.width * tl), round(bieu_tuong.height * tl)), Image.LANCZOS)
nen.paste(bt, ((N - bt.width) // 2, (N - bt.height) // 2))

ra_desktop = os.path.join(GOC, 'nen-tang', 'desktop')
ra_web = os.path.join(GOC, 'nen-tang', 'css', 'img')
nen.resize((256, 256), Image.LANCZOS).save(os.path.join(ra_desktop, 'icon.png'))
nen.resize((180, 180), Image.LANCZOS).save(os.path.join(ra_web, 'cc1-icon-180.png'))
nen.resize((64, 64), Image.LANCZOS).save(os.path.join(ra_web, 'cc1-icon-64.png'))
co = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
anh = nen.resize((256, 256), Image.LANCZOS)
anh.save(os.path.join(ra_desktop, 'icon.ico'), sizes=co)
anh.save(os.path.join(ra_web, 'favicon.ico'), sizes=co[:4])
print('biểu tượng cắt', x0, x1, bieu_tuong.size)
