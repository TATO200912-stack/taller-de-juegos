import re
D='src/';r=lambda f:open(D+f,encoding='utf8').read()
cab='''// Galgos en la llanura · animales.js — galgos, liebre, galguero, trailla y manos en primera persona.
// Modulo ES sin dependencias: recibe THREE (r160). Uso y API: ../NOTAS.md. Creditos: assets/CREDITOS.md
// La animacion no usa clips: cada fotograma se calcula la marcha, la columna y las patas por cinematica inversa,
// con los pies anclados al terreno. Por eso el ritmo siempre coincide con la velocidad real.
'''
esq='// esqueletos de reposo (copia de los GLB, para el respaldo sin descargas)\nconst ESQ={galgo:'+open('esc/galgo_esq.json').read()+',liebre:'+open('esc/liebre_esq.json').read()+'};\n'
s=cab+r('motor.js')+esq+r('piel.js')+r('persona.js')+r('api.js')
open(r'../../animales.js','w',encoding='utf8',newline='\n').write(s);print(len(s))
