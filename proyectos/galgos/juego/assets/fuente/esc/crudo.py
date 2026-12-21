import sys;from sdf import np
d=np.load(sys.argv[1]);np.concatenate([d['V'],d['N'],d['A'][:,None]],1).astype('f4').tofile('c_v.bin');d['T'].astype('u4').tofile('c_i.bin')
