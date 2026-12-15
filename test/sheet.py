import sys; from PIL import Image
out, *f = sys.argv[1:]; ims=[Image.open(x).convert('RGB') for x in f]; s=0.72
ims=[i.resize((int(i.width*s),int(i.height*s))) for i in ims]; W=sum(i.width for i in ims)+14*(len(ims)-1); H=max(i.height for i in ims)
c=Image.new('RGB',(W,H),'#777'); x=0
for i in ims: c.paste(i,(x,0)); x+=i.width+14
c.save(out)
