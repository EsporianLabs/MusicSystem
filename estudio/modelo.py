"""Prepara los dos modelos que usa Sónico para separar una canción y sacar notas, listos para correr en el navegador.

    python estudio/modelo.py SALIDA NMP_ONNX

Demucs v4 "htdemucs_6s" (Meta AI, MIT): separa voz, batería, bajo, guitarra, piano y el resto. La transformada de Fourier queda
afuera del modelo (la hace separador.js) y los pesos van en 16 bits, partidos en archivos de hasta 24 MB.
NMP_ONNX es el modelo de Basic Pitch (Spotify, Apache 2.0): sale de basic_pitch/saved_models/icassp_2022/nmp.onnx.
Necesita: pip install demucs onnx onnxruntime onnxscript
"""
import sys, shutil, json
from pathlib import Path
import torch, onnx, numpy as np
from onnx import numpy_helper, helper, TensorProto
from demucs.pretrained import get_model
SAL = Path(sys.argv[1]); SAL.mkdir(parents=True, exist_ok=True); N = 343980


class Nucleo(torch.nn.Module):
    """El mismo modelo, con la magnitud como entrada y sin la transformada de vuelta."""
    def __init__(s, m): super().__init__(); s.m = m
    def forward(s, mix, mag):
        m, caja = s.m, {}; m._spec = lambda x: x; m._magnitude = lambda z: mag; m._mask = lambda z, x: x
        def afuera(x, largo): caja['x'] = x; return torch.zeros(1)
        m._ispec = afuera; r = m(mix); return caja['x'], r


def main():
    m = get_model('htdemucs_6s').models[0].eval().float(); m.use_train_segment = True; assert int(m.segment * m.samplerate) == N; print(m.sources)
    for mod in m.modules():
        if isinstance(mod, torch.nn.TransformerEncoderLayer): mod.activation_relu_or_gelu = 0            # sin el atajo rápido de PyTorch, que no se exporta
    torch.backends.mha.set_fastpath_enabled(False); f = SAL / 'crudo.onnx'
    with torch.no_grad(): torch.onnx.export(Nucleo(m), (torch.randn(1, 2, N), torch.randn(1, 4, 2048, 336)), str(f), input_names=['mix', 'mag'], output_names=['frec', 'tiempo'], opset_version=17, do_constant_folding=True, dynamo=False)
    g = onnx.load(str(f)); n = 0; nuevos = []; conv = []
    for t in g.graph.initializer:
        a = numpy_helper.to_array(t)
        if a.dtype == np.float32 and a.size > 512: t2 = numpy_helper.from_array(a.astype(np.float16), t.name + '_m'); nuevos.append(t2); conv.append(helper.make_node('Cast', [t.name + '_m'], [t.name], to=TensorProto.FLOAT))
        else: nuevos.append(t)
        n += a.size
    del g.graph.initializer[:]; g.graph.initializer.extend(nuevos); L = conv + list(g.graph.node); del g.graph.node[:]; g.graph.node.extend(L); onnx.save(g, str(SAL / 'medio.onnx'))
    d = (SAL / 'medio.onnx').read_bytes(); k = 24 << 20; P = []
    for i in range(0, len(d), k): p = f'separa-{i // k}.bin'; (SAL / p).write_bytes(d[i:i + k]); P.append(p)
    shutil.copy(sys.argv[2], SAL / 'notas.bin'); (SAL / 'modelos.json').write_text(json.dumps(dict(partes=P, bytes=len(d), fuentes=m.sources))); print(n / 1e6, 'M', len(d) / 1e6, 'MB', P)


if __name__ == '__main__': main()
