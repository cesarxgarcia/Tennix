import sys; sys.path.insert(0,'tools'); from cam import *
W=[(-5.485,11.885),(-4.115,11.885),(-4.115,6.40),(4.115,6.40),(0,6.40),(0,0),(-6.40,0),(6.40,0),(-4.115,-11.885),(-4.115,-6.40),(4.115,-6.40),(0,-6.40)]
I=[(2224,6955),(2835,6632),(1610,5513),(3681,4943),(2770,5193),(1845,4670),(273,4972),(3002,4467),(285,4298),(502,4502),(1965,4298),(1290,4395)]
c=Cam(W,I,(4700,7050))
def depth(u,v):
    X,Z=c.ground(u,v); p=c.r1*X+c.r2*Z+c.t; return p[2]
def pxm(u,v): return c.f/depth(u,v)
g=lambda u,v:c.ground(u,v).round(2)
print('camera',c.C.round(2),'f',round(c.f))
print('far player h',round(c.height((1525,4330),(1525,4020)),2))
print('tall post base',g(3325,4416),'h',round(c.height((3325,4416),(3325,3811)),2))
print('2nd tall post base',g(4559,4748))
for b,t in(((4076,4619),(4076,4377)),((4374,4698),(4374,4464))): print('railing at',g(*b),'h',round(c.height(b,t),2))
for u,v in((3350,4338),(3569,4495),(3806,4540),(4076,4619),(4374,4698),(4670,4780)): print(' rail post',g(u,v))
print('far post A',g(675,4053),'h',round(c.height((675,4053),(675,3800)),2)); print('far post C',g(1855,3978),'h',round(c.height((1855,3978),(1855,3588)),2))
for p in((469,4077),(1000,4014),(1406,3991)): print('clay/lawn edge',g(*p))
print('cedar base',g(1078,3850),'px/m there',round(pxm(1078,3850),1),'trunk dia at 2 m',round(141/pxm(1078,3850),2),'at base',round(211/pxm(1078,3850),2))
print('cedar height to top v=1551:',round(c.height((1078,3850),(1078,1551)),1),'crown width',round(1762/pxm(1078,3850),1))
print('hydrangea h',round(c.height((625,3866),(625,3803)),2),'at',g(625,3866))
print('board top',round(c.height((1284,3952),(1284,3600)),2),'at',g(1284,3952))
print('cabana h',round(c.height((172,4061),(172,3827)),2),'at',g(172,4061))
print('scales px/m at near player',[round(x) for x in c.scale(3900,6200)],'far baseline',[round(x) for x in c.scale(1000,4200)])
