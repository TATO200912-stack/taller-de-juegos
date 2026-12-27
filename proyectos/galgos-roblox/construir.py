# -*- coding: utf-8 -*-
"""Convierte src/ (estructura estilo Rojo) en Galgos.rbxlx, un lugar que Roblox Studio abre sin plugins.

Reglas:
  carpeta de primer nivel  -> servicio (Workspace, ReplicatedStorage, ServerScriptService, StarterGui, StarterPlayer...)
  carpeta dentro           -> Folder (o StarterPlayerScripts / StarterCharacterScripts dentro de StarterPlayer)
  x.server.luau            -> Script
  x.client.luau            -> LocalScript
  x.luau                   -> ModuleScript
  init.server.luau / init.client.luau / init.luau -> la propia carpeta pasa a ser ese script, con sus hijos dentro
Uso: python construir.py   (escribe Galgos.rbxlx junto a este archivo)
"""
import os
import sys
import xml.etree.ElementTree as ET
from xml.sax.saxutils import escape

RAIZ = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(RAIZ, "src")
SALIDA = os.path.join(RAIZ, "Galgos.rbxlx")

SERVICIOS = ["Workspace", "Lighting", "Players", "ReplicatedStorage", "ServerScriptService",
             "ServerStorage", "StarterGui", "StarterPack", "StarterPlayer", "SoundService", "Chat", "Teams"]
CLASES_ESPECIALES = {"StarterPlayerScripts", "StarterCharacterScripts"}


class Ref:
    n = 0

    @classmethod
    def nuevo(cls):
        cls.n += 1
        return "RBX%08X" % cls.n


def cdata(texto):
    # "]]>" no puede ir dentro de un CDATA: se parte en dos
    return "<![CDATA[" + texto.replace("]]>", "]]]]><![CDATA[>") + "]]>"


class Item:
    def __init__(self, clase, nombre, props=None):
        self.clase = clase
        self.nombre = nombre
        self.props = props or []  # lista de cadenas XML ya formadas
        self.hijos = []

    def hijo(self, nombre):
        for h in self.hijos:
            if h.nombre == nombre:
                return h
        return None

    def xml(self, sangria=1):
        p = "  " * sangria
        out = [f'{p}<Item class="{self.clase}" referent="{Ref.nuevo()}">', f"{p}  <Properties>",
               f'{p}    <string name="Name">{escape(self.nombre)}</string>']
        for pr in self.props:
            out.append(f"{p}    {pr}")
        out.append(f"{p}  </Properties>")
        for h in self.hijos:
            out.append(h.xml(sangria + 1))
        out.append(f"{p}</Item>")
        return "\n".join(out)


def cframe(nombre, x, y, z):
    return (f'<CoordinateFrame name="{nombre}"><X>{x}</X><Y>{y}</Y><Z>{z}</Z>'
            "<R00>1</R00><R01>0</R01><R02>0</R02><R10>0</R10><R11>1</R11><R12>0</R12>"
            "<R20>0</R20><R21>0</R21><R22>1</R22></CoordinateFrame>")


def v3(nombre, x, y, z):
    return f'<Vector3 name="{nombre}"><X>{x}</X><Y>{y}</Y><Z>{z}</Z></Vector3>'


def color3(nombre, r, g, b):
    return f'<Color3 name="{nombre}"><R>{r}</R><G>{g}</G><B>{b}</B></Color3>'


def color8(r, g, b):
    return f'<Color3uint8 name="Color3uint8">{(0xFF << 24) | (r << 16) | (g << 8) | b}</Color3uint8>'


def script(clase, nombre, fuente):
    props = [f'<ProtectedString name="Source">{cdata(fuente)}</ProtectedString>']
    if clase in ("Script", "LocalScript"):
        props.append('<bool name="Disabled">false</bool>')
    return Item(clase, nombre, props)


def tipo_de(archivo):
    if archivo.endswith(".server.luau") or archivo.endswith(".server.lua"):
        return "Script", archivo.rsplit(".server.", 1)[0]
    if archivo.endswith(".client.luau") or archivo.endswith(".client.lua"):
        return "LocalScript", archivo.rsplit(".client.", 1)[0]
    if archivo.endswith(".luau") or archivo.endswith(".lua"):
        return "ModuleScript", archivo.rsplit(".", 1)[0]
    return None, None


def leer(ruta):
    with open(ruta, encoding="utf-8-sig") as f:
        return f.read().replace("\r\n", "\n")


def llenar(item, carpeta):
    """Mete en item los hijos de carpeta (sin contar su init)."""
    for nombre in sorted(os.listdir(carpeta)):
        ruta = os.path.join(carpeta, nombre)
        if nombre.startswith(".") or nombre == "__pycache__":
            continue
        if os.path.isdir(ruta):
            item.hijos.append(desde_carpeta(nombre, ruta, item.clase))
        else:
            clase, base = tipo_de(nombre)
            if not clase or base == "init":
                continue
            item.hijos.append(script(clase, base, leer(ruta)))


def desde_carpeta(nombre, ruta, clase_padre):
    init = None
    for n in os.listdir(ruta):
        clase, base = tipo_de(n)
        if base == "init":
            init = (clase, os.path.join(ruta, n))
    if init:
        it = script(init[0], nombre, leer(init[1]))
    elif clase_padre == "StarterPlayer" and nombre in CLASES_ESPECIALES:
        it = Item(nombre, nombre)
    else:
        it = Item("Folder", nombre)
    llenar(it, ruta)
    return it


def servicios_base():
    S = {}
    ws = Item("Workspace", "Workspace", ['<float name="Gravity">196.2</float>',
                                         '<float name="FallenPartsDestroyHeight">-500</float>'])
    # punto de aparición: invisible y sin chocar; el servidor pone a cada jugador sobre el suelo al aparecer
    ws.hijos.append(Item("SpawnLocation", "Salida", [
        cframe("CFrame", 0, 120, 0), v3("size", 12, 1, 12), '<bool name="Anchored">true</bool>',
        '<bool name="CanCollide">false</bool>', '<bool name="Neutral">true</bool>',
        '<int name="Duration">0</int>', '<float name="Transparency">1</float>', color8(163, 162, 165)]))
    S["Workspace"] = ws
    S["Lighting"] = Item("Lighting", "Lighting", [
        '<float name="ClockTime">9.5</float>', '<float name="Brightness">2.2</float>',
        color3("Ambient", 0.36, 0.34, 0.3), color3("OutdoorAmbient", 0.55, 0.52, 0.46),
        '<float name="GeographicLatitude">40</float>', '<bool name="GlobalShadows">true</bool>',
        '<float name="EnvironmentDiffuseScale">1</float>', '<float name="EnvironmentSpecularScale">0.5</float>',
        '<token name="Technology">3</token>'])
    S["Players"] = Item("Players", "Players", ['<int name="MaxPlayers">6</int>'])
    for n in ("ReplicatedStorage", "ServerScriptService", "ServerStorage", "StarterGui", "StarterPack", "SoundService"):
        S[n] = Item(n, n)
    sp = Item("StarterPlayer", "StarterPlayer", ['<float name="CharacterWalkSpeed">16</float>',
                                                 '<bool name="LoadCharacterAppearance">true</bool>'])
    sp.hijos.append(Item("StarterPlayerScripts", "StarterPlayerScripts"))
    sp.hijos.append(Item("StarterCharacterScripts", "StarterCharacterScripts"))
    S["StarterPlayer"] = sp
    return S


def construir():
    if not os.path.isdir(SRC):
        sys.exit("No encuentro la carpeta src/")
    Ref.n = 0
    S = servicios_base()
    for nombre in sorted(os.listdir(SRC)):
        ruta = os.path.join(SRC, nombre)
        if not os.path.isdir(ruta):
            continue
        if nombre not in SERVICIOS:
            print("Aviso: carpeta de primer nivel que no es un servicio, va a ReplicatedStorage:", nombre)
            S["ReplicatedStorage"].hijos.append(desde_carpeta(nombre, ruta, "ReplicatedStorage"))
            continue
        if nombre not in S:
            S[nombre] = Item(nombre, nombre)
        srv = S[nombre]
        for sub in sorted(os.listdir(ruta)):
            r2 = os.path.join(ruta, sub)
            if os.path.isdir(r2):
                ya = srv.hijo(sub)
                if ya is not None and ya.clase in CLASES_ESPECIALES:
                    llenar(ya, r2)
                else:
                    srv.hijos.append(desde_carpeta(sub, r2, srv.clase))
            else:
                clase, base = tipo_de(sub)
                if clase and base != "init":
                    srv.hijos.append(script(clase, base, leer(r2)))
    orden = ["Workspace", "Lighting", "Players", "ReplicatedStorage", "ServerScriptService", "ServerStorage",
             "StarterGui", "StarterPack", "StarterPlayer", "SoundService"] + [k for k in S if k not in SERVICIOS[:11]]
    vistos = []
    cuerpo = []
    for k in orden:
        if k in S and k not in vistos:
            vistos.append(k)
            cuerpo.append(S[k].xml())
    texto = ('<roblox xmlns:xmime="http://www.w3.org/2005/05/xmlmime" '
             'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" '
             'xsi:noNamespaceSchemaLocation="http://www.roblox.com/roblox.xsd" version="4">\n'
             "  <External>null</External>\n  <External>nil</External>\n" + "\n".join(cuerpo) + "\n</roblox>\n")
    with open(SALIDA, "w", encoding="utf-8", newline="\n") as f:
        f.write(texto)
    # comprobaciones: que parsee, referents únicos, fuentes intactas
    arbol = ET.parse(SALIDA).getroot()
    refs = [e.get("referent") for e in arbol.iter("Item")]
    assert len(refs) == len(set(refs)), "referents repetidos"
    n = {"Script": 0, "LocalScript": 0, "ModuleScript": 0}
    for e in arbol.iter("Item"):
        c = e.get("class")
        if c in n:
            n[c] += 1
            src = e.find("Properties/ProtectedString[@name='Source']")
            assert src is not None and src.text, "script sin Source: " + e.find("Properties/string").text
    print(f"Galgos.rbxlx escrito: {len(refs)} objetos, {n['Script']} Script, {n['LocalScript']} LocalScript, "
          f"{n['ModuleScript']} ModuleScript, {os.path.getsize(SALIDA) // 1024} KB")


if __name__ == "__main__":
    construir()
