exec(open('.tmp/chart.py').read().split('maps={')[0])
fig,axes=plt.subplots(2,4,figsize=(12,6.5),layout='constrained')
for row,v in enumerate(('before','after')):
 for col,m in enumerate(json.load(open('.tmp/tiny-maps-'+v+'.json'))):
  ax=axes[row,col];g=[[list(colors).index(x) for x in l] for l in m['grid']]
  ax.imshow(g,interpolation='nearest',cmap=ListedColormap(list(colors.values())),vmin=-.5,vmax=len(colors)-.5,extent=(-36.5,28.5,28.5,-36.5))
  d=m['zoom']*24;ax.plot([0,d,d,0,0],[0,0,d,d,0],color='#293641',lw=.75);ax.plot([d/2],[d/2],'+',color='black',markersize=7,mew=1)
  ax.set_xticks([-30,-15,0,15]);ax.set_yticks([-30,-15,0,15]);ax.spines[['right','top']].set_visible(False)
  if row==0:ax.set_title(('Frame' if m['kind']=='frame' else 'Inner element')+' at '+str(round(100*m['zoom']))+'%')
  if col==0:ax.set_ylabel(v.title()+' · y offset (px)')
  if row==1:ax.set_xlabel('x offset (px)')
fig.suptitle('24 × 24 document px · cross marks the draggable center',fontsize=16)
fig.legend(handles=[Patch(color=c,label=l) for c,l in zip(colors.values(),['Corner resize','Rotation','Edge resize','Radius knob','Frame move','Other / inner shield'])],loc='outside lower center',ncol=6,frameon=False)
fig.savefig(dest/'tiny-hit-map.png',dpi=140);plt.close(fig)
