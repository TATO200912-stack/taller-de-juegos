from hornear import *
def cadena_z(x,nodos,anch):
    """reparte a lo largo de x (creciente) entre huesos cuyos limites son nodos; anch=semiancho de mezcla"""
    c=[paso(x,l-anch,l+anch) for l in nodos];c=[np.ones_like(x)]+c+[np.zeros_like(x)];return [c[i]-c[i+1] for i in range(len(nodos)+1)]

def junta(ruta,hu,piezas,extra,nom,dedo,escala):
    b=0;VV=[];NN=[];TT=[];WW=[];A1=[];B1=[]
    for P,Nn,Tt,w,ra,rb in piezas: VV.append(P);NN.append(Nn);TT.append(Tt+b);WW.append(w);A1.append(ra);B1.append(rb);b+=len(P)
    glb(ruta,hu,np.concatenate(VV),np.concatenate(NN),np.concatenate(TT),cuatro(np.concatenate(WW)),np.concatenate(A1),np.concatenate(B1),extra)
    json.dump({'J':{h[0]:[round(float(x),4) for x in h[2]] for h in hu},'padre':{h[0]:h[1] for h in hu},'orden':[h[0] for h in hu],'ex':extra,'dedo':dedo,'escala':escala},open(nom+'_esq.json','w'),separators=(',',':'))
