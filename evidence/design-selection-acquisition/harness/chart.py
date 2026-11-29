from pathlib import Path
import json,math,collections,statistics
import numpy as np
import matplotlib.pyplot as plt
from matplotlib.colors import ListedColormap
from matplotlib.patches import Patch
dest=Path('.tmp/evidence-root/evidence/design-selection-acquisition')
names=['frame','plain','rectangle','rectangle'];modes=['normal','normal','hidden','revealed'];colors={'C':'#2476c9','R':'#864dac','E':'#df8e2a','K':'#cd3e65','M':'#b5d4c2','.':'#e8e8e8'}
maps={v:json.load(open('.tmp/maps-'+v+'.json')) for v in ['before','after']}
for zoom in (1,.32):
 fig,axs=plt.subplots(2,4,figsize=(12,6.5),layout='constrained')
 for row,v in enumerate(('before','after')):
  for col,(k,mode) in enumerate(zip(names,modes)):
   m=next(m for m in maps[v] if m['zoom']==zoom and m['kind']==k and m['mode']==mode)
   g=[[list(colors).index(x) for x in line] for line in m['grid']]
   ax=axs[row,col];ax.imshow(g,interpolation='nearest',cmap=ListedColormap(list(colors.values())),vmin=-.5,vmax=len(colors)-.5,extent=(-36.5,28.5,28.5,-36.5))
   ax.plot([0,28],[0,0],color='#293641',lw=.75);ax.plot([0,0],[0,28],color='#293641',lw=.75);ax.set_xticks([-30,-15,0,15]);ax.set_yticks([-30,-15,0,15]);ax.spines[['right','top']].set_visible(False)
   if row==0:ax.set_title(['Frame','Inner element','Radius hidden','Radius revealed'][col],fontsize=12)
   if col==0:ax.set_ylabel(v.title()+' · y offset (px)')
   if row==1:ax.set_xlabel('x offset (px)')
 fig.suptitle('Top-left corner hit map at '+str(round(zoom*100))+'% zoom',fontsize=17)
 fig.legend(handles=[Patch(color=c,label=l) for c,l in zip(colors.values(),['Corner resize','Rotation','Edge resize','Radius knob','Frame move','Other / inner shield'])],loc='outside lower center',ncol=6,frameon=False)
 fig.savefig(dest/('hit-map-'+str(round(100*zoom))+'.png'),dpi=140);plt.close(fig)
