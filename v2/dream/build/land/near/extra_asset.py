# each piece alone: 4 views, sun 30 degrees up + sky, 24 samples, 960 px
exec(open(ND+'/extra_common.py').read()); light(sc,30.,30.); cycles(sc,24,960,540)
V={'wall_1_from_court':((-3.5,1.6,-1.),(-14.,2.6,-7.),35),'wall_2_along':((-12.4,1.7,15.),(-13.8,2.2,-22.),35),'wall_3_close':((-11.6,1.5,-8.),(-13.7,1.5,-9.2),35),'wall_4_above':((2.,17.,0.),(-18.,4.,-9.),35),
   'ground_1_above_fence':((0.,66.2,.01),(0.,0.,0.),62.8),'ground_2_above_lake':((0.,82.,-10.49),(0.,0.,-10.5),62.8),'ground_3_right_path':((10.4,1.6,17.),(10.7,.2,-12.),35),'ground_4_lake_lawn':((40.,11.,-24.),(18.,-2.,4.),35)}
for k,(p,l,ln) in V.items(): pcam(p,l,ln); shot(sc,STILLS+k+'.png')
