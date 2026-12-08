import sys, os
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle
import numpy as np
plt.rcParams["font.family"] = "Liberation Serif"
def fig_scheme(path):
    fig, ax = plt.subplots(figsize=(7.2, 6.0)); ax.axis("off"); ax.set_xlim(0, 10); ax.set_ylim(0, 10)
    ax.plot([0.5, 9.5], [9, 9], "k", lw=1.2); ax.text(0.2, 9.15, "Mặt đất tự nhiên (cao độ ±0,00)", fontsize=10)
    for x in range(1, 19): ax.plot([x*0.5, x*0.5-0.15], [9, 8.85], "k", lw=0.6)
    ax.plot([0.5, 9.5], [8.0, 8.0], "b--", lw=1); ax.text(7.0, 8.08, "MNN", color="b", fontsize=10)
    ax.add_patch(Rectangle((3.6, 4.9), 1.8, 0.7, fc="#cfe2f3", ec="k", lw=1.5))
    ax.plot([4.5, 4.5], [10, 0.4], "k-.", lw=0.8); ax.plot([3.6, 5.4], [4.88, 4.88], "k", lw=2)
    for x in (3.8, 4.1, 4.4, 4.7, 5.0, 5.3): ax.annotate("", xy=(x, 4.9), xytext=(x, 5.9), arrowprops=dict(arrowstyle="->", lw=1))
    ax.text(5.6, 5.1, "p", fontsize=12, style="italic"); ax.text(3.0, 5.15, "b", fontsize=12, style="italic")
    ax.text(5.5, 4.55, "Cao độ đáy móng (FL)", fontsize=10)
    ax.annotate("", xy=(1.0, 9), xytext=(1.0, 4.9), arrowprops=dict(arrowstyle="<->", lw=0.8)); ax.text(0.55, 6.9, "d", fontsize=12, style="italic")
    ax.annotate("", xy=(1.0, 4.9), xytext=(1.0, 0.8), arrowprops=dict(arrowstyle="<->", lw=0.8)); ax.text(0.45, 2.6, "Hc", fontsize=12, style="italic")
    zz = np.linspace(0, 1, 60); y = 4.9 - 4.1*zz
    ax.plot(4.5 + 3.1*(1-zz)**2.2, y, "k", lw=1.2); ax.plot(4.5 - 3.3*(0.95*zz+0.05), y, "r", lw=1.2)
    ax.text(7.7, 4.0, "σzp = α·p", fontsize=10); ax.text(1.0, 1.0, "σzg", fontsize=10, color="r")
    ax.plot([0.5, 9.5], [0.8, 0.8], "k", lw=1); ax.text(5.8, 0.9, "Đáy tầng chịu nén (σzp = 0,5σzg)", fontsize=10)
    ax.plot([0.5, 9.5], [3.8]*2, "k:", lw=0.8); ax.plot([0.5, 9.5], [3.2]*2, "k:", lw=0.8); ax.text(8.2, 3.4, "hi", fontsize=11, style="italic")
    fig.savefig(path, dpi=200, bbox_inches="tight"); plt.close(fig)
if __name__ == "__main__": fig_scheme(sys.argv[1])
