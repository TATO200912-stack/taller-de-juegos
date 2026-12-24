import re,sys
OUT=sys.argv[1] if len(sys.argv)>1 else r'../../animales.js'
D='src/';r=lambda f:open(D+f,encoding='utf8').read()
cab='''// Galgos en la llanura · animales.js — galgos, liebre, galguero, trailla y manos en primera persona.
// Modulo ES sin dependencias: recibe THREE (r160). Uso y API: ../NOTAS.md. Creditos: assets/CREDITOS.md
// La animacion no usa clips: cada fotograma se calcula la marcha, la columna y las patas por cinematica inversa,
// con los pies anclados al terreno. Por eso el ritmo siempre coincide con la velocidad real.
// Caidas, tropiezos, empujones y la liebre cobrada: muneco articulado con fisica de verdad (fisica.js).
import { definirMuneco, Muneco, ROCE } from './fisica.js';
'''
esq='// esqueletos de reposo (copia de los GLB, para el respaldo sin descargas)\nconst ESQ={galgo:'+open('esc/galgo_esq.json').read()+',liebre:'+open('esc/liebre_esq.json').read()+'};\n'
s=cab+r('motor.js')+esq+r('piel.js')+r('edad.js')+r('persona.js')+r('api.js')
open(OUT,'w',encoding='utf8',newline='\n').write(s);print(len(s))
