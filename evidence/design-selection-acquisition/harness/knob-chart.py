exec(open('.tmp/chart.py').read().split('maps={')[0])
fig,axes=plt.subplots(2,2,figsize=(8.2,7.5),layout='constrained')
for row,v in enumerate(('before','after')):
 mset=json.load(open('.tmp/'+('prior-radius-maps.json' if v=='before' else 'maps-after.json')));metrics=json.load(open('.tmp/diagonal-chromium-'+v+'.json'))
 for col,z in enumerate((1,.32)):
  m=next(m for m in mset if m['kind']=='rectangle' and m['mode']=='revealed' and m['zoom']==z)
  d=next(r for r in metrics if r['corner']=='nw' and r['transform']=='none' and r['zoom']==z)
  ax=axes[row,col];g=[[list(colors).index(x) for x in l] for l in m['grid']]
  ax.imshow(g,interpolation='nearest',cmap=ListedColormap(list(colors.values())),vmin=-.5,vmax=len(colors)-.5,extent=(-36.5,28.5,28.5,-36.5))
  x,y=d['edgeB'],d['edgeA'];ax.plot([0,28],[0,0],color='#293641',lw=.9);ax.plot([0,0],[0,28],color='#293641',lw=.9)
  ax.plot([0,28],[0,28],ls='--',lw=.9,color='#555');ax.plot([0,x,x],[y,y,0],lw=.7,color='#333');ax.plot(x,y,'+',color='white',markersize=8)
  ax.set_xlim(-13,28);ax.set_ylim(28,-13);ax.set_xticks([-10,0,10,20]);ax.set_yticks([-10,0,10,20]);ax.set_xlabel('x offset from corner (screen px)');ax.set_ylabel('y offset (screen px)')
  ax.set_title(('Prior' if row==0 else 'Corrected')+'  ·  '+str(round(100*z))+'% zoom  ·  '+f'({x:.1f}, {y:.1f}) px',fontsize=11)
fig.suptitle('Radius knob relative to the selected corner',fontsize=16)
fig.legend(handles=[Patch(color=colors[k],label=l) for k,l in [('C','Corner resize'),('E','Side resize'),('K','Radius edit'),('R','Rotate'),('.','Canvas shield')]],loc='outside lower center',ncol=5,frameon=False)
fig.savefig(dest/'radius-bisector.png',dpi=150);plt.close(fig)
