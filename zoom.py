from PIL import Image
im = Image.open('/downloads/emu/brand-after-login.png')
w, h = im.size
print('size', w, h)
box = (int(w*0.40), int(h*0.05), int(w*0.60), int(h*0.16))
c = im.crop(box)
c = c.resize((c.width*5, c.height*5), Image.NEAREST)
c.save('/downloads/emu/shield-zoom.png')
print('cropped', box, c.size)
