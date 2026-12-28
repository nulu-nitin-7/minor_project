"""Charts used by all the notebooks, so they look and read the same way.

In every chart about people, orange means "has the condition" and blue means
"does not have it". The two colours were checked for colour-blind readers.
"""
import logging

import matplotlib.pyplot as plt
import numpy as np
from matplotlib.colors import LinearSegmentedColormap
from matplotlib.patches import Patch, PathPatch
from matplotlib.path import Path
from PIL import Image

WITHOUT, WITH = "#257de0", "#f47230"
INK, SOFT, GRID, AXIS, QUIET = "#191919", "#666666", "#e7e7e7", "#c2c2c2", "#b9c0c7"
BLUES = LinearSegmentedColormap.from_list("blues", ["#cce3fd", "#6aabf1", "#257de0", "#0e3d7e"])
VALUE = LinearSegmentedColormap.from_list("value", ["#9dc8f7", "#257de0", "#0e3d7e"])
BLUE_RED = LinearSegmentedColormap.from_list("blue_red", ["#1b64be", "#84b9f3", "#efefef", "#f3a2a2", "#c93536"])


def style():
    logging.getLogger("matplotlib.font_manager").setLevel(logging.ERROR)
    plt.rcParams.update({
        "figure.dpi": 110, "savefig.bbox": "tight", "figure.facecolor": "white", "figure.constrained_layout.use": True,
        "font.family": ["Segoe UI", "DejaVu Sans"], "font.size": 10, "text.color": INK,
        "axes.spines.top": False, "axes.spines.right": False, "axes.spines.left": False, "axes.edgecolor": AXIS,
        "axes.titlesize": 11, "axes.titleweight": "semibold", "axes.titlelocation": "left", "axes.labelcolor": SOFT,
        "axes.grid": True, "axes.grid.axis": "y", "axes.axisbelow": True, "grid.color": GRID, "grid.linewidth": 0.8,
        "xtick.color": SOFT, "ytick.color": SOFT, "xtick.major.size": 0, "ytick.major.size": 0,
        "legend.frameon": False, "lines.linewidth": 1.6, "lines.solid_capstyle": "round",
    })


def _heading(fig, title, note=""):
    fig.suptitle(title + (f"\n{note}" if note else ""), x=0.01, ha="left", fontsize=12, color=INK)


def _bar(ax, y, value, colour, thickness=0.6):
    """A bar that is square where it starts and slightly rounded where it ends."""
    to_px, back = ax.transData.transform, ax.transData.inverted().transform
    (x0, y0), (x1, y1) = to_px((0, y - thickness / 2)), to_px((value, y + thickness / 2))
    r = min(4, abs(x1 - x0), abs(y1 - y0) / 2)
    h, v = r if x1 >= x0 else -r, r if y1 >= y0 else -r
    points = [(x0, y0), (x1 - h, y0), (x1, y0), (x1, y0 + v), (x1, y1 - v), (x1, y1), (x1 - h, y1), (x0, y1), (x0, y0)]
    codes = [Path.MOVETO, Path.LINETO, Path.CURVE3, Path.CURVE3, Path.LINETO, Path.CURVE3, Path.CURVE3, Path.LINETO, Path.CLOSEPOLY]
    ax.add_patch(PathPatch(Path(back(points), codes), facecolor=colour, linewidth=0))


def bars(values, title, note="", show="{:.0f}", highlight=None, limit=None):
    """Horizontal bars from a {name: number} mapping, in the order given, with the number at the end of each."""
    names, numbers = list(values), [float(v) for v in values.values()]
    fig, ax = plt.subplots(figsize=(7.5, 0.32 * len(names) + 0.9))
    top = limit or max(numbers + [1e-9]) * 1.12
    ax.set(xlim=(0, top), ylim=(len(names) - 0.4, -0.6), yticks=range(len(names)), yticklabels=names, xticks=[])
    ax.grid(False)
    ax.spines["bottom"].set_visible(False)
    ax.tick_params(axis="y", colors=INK)
    _heading(fig, title, note)
    fig.canvas.draw()
    for i, number in enumerate(numbers):
        _bar(ax, i, number, WITHOUT if highlight is None or names[i] == highlight else QUIET)
        ax.annotate(show.format(number), (number, i), xytext=(5, 0), textcoords="offset points", va="center", color=INK)
    plt.show()


def distributions(data, columns, target, names, groups, title, per_row=3):
    """How a measurement is spread in people with and without the condition. One small chart per measurement."""
    rows = -(-len(columns) // per_row)
    fig, axes = plt.subplots(rows, per_row, figsize=(3.3 * per_row, 2.0 * rows + 0.5), squeeze=False)
    for ax, column in zip(axes.flat, columns):
        known = data[column].dropna()
        edges = np.linspace(known.quantile(0.005), known.quantile(0.995), 22)
        for value, colour in ((0, WITHOUT), (1, WITH)):
            group = data.loc[data[target] == value, column].dropna().clip(edges[0], edges[-1])
            share = np.histogram(group, edges)[0] / max(len(group), 1)
            ax.stairs(share, edges, fill=True, alpha=0.12, color=colour)
            ax.stairs(share, edges, color=colour, linewidth=1.6, label=groups[value])
        ax.set_title(names.get(column, column), fontsize=10)
        ax.set_yticks([])
        ax.grid(False)
    for ax in axes.flat[len(columns):]:
        ax.set_visible(False)
    handles, labels = axes.flat[0].get_legend_handles_labels()
    fig.legend(handles, labels, loc="outside lower left", ncols=2)
    _heading(fig, title)
    plt.show()


def yes_no(data, columns, target, names, title, note=""):
    """For yes/no answers: how many of the people who said yes, and who said no, have the condition."""
    table = {c: (data.loc[data[c] == 0, target].mean() * 100, data.loc[data[c] == 1, target].mean() * 100) for c in columns}
    order = sorted(columns, key=lambda c: table[c][1] - table[c][0], reverse=True)
    fig, ax = plt.subplots(figsize=(7.5, 0.34 * len(order) + 1.2))
    for i, column in enumerate(order):
        no, yes = table[column]
        ax.plot([no, yes], [i, i], color=AXIS, linewidth=1.6, zorder=1)
        ax.scatter(no, i, s=62, color="#9dc8f7", edgecolor="white", linewidth=1.5, zorder=2, clip_on=False, label="Answered no" if i == 0 else None)
        ax.scatter(yes, i, s=62, color="#1757ac", edgecolor="white", linewidth=1.5, zorder=3, clip_on=False, label="Answered yes" if i == 0 else None)
    ax.set(ylim=(len(order) - 0.4, -0.6), yticks=range(len(order)), yticklabels=[names.get(c, c) for c in order], xlim=(0, 100))
    ax.xaxis.set_major_formatter(lambda v, _: f"{v:.0f}%")
    ax.grid(axis="y", visible=False)
    ax.grid(axis="x", visible=True)
    ax.tick_params(axis="y", colors=INK)
    fig.legend(loc="outside lower left", ncols=2)
    _heading(fig, title, note)
    plt.show()


def directions(push, expected, names, title, note="", show="{:+.0f}"):
    """Bars to both sides of zero. With `expected` (+1 or -1 per answer), orange marks what points the wrong way."""
    order = sorted(push, key=push.get, reverse=True)
    low, high = min(0, *push.values()), max(0, *push.values())
    room = (high - low) * 0.12
    fig, ax = plt.subplots(figsize=(7.5, 0.32 * len(order) + 1.3))
    ax.set(xlim=(low - room, high + room), ylim=(len(order) - 0.4, -0.6), yticks=range(len(order)), yticklabels=[names[q] for q in order], xticks=[])
    ax.axvline(0, color=AXIS, linewidth=1)
    ax.grid(False)
    ax.spines["bottom"].set_visible(False)
    ax.tick_params(axis="y", colors=INK)
    if expected:
        fig.legend(handles=[Patch(color=WITHOUT, label="Fits medical knowledge, or nothing known"), Patch(color=WITH, label="Points the wrong way")], loc="outside lower left", ncols=2)
    _heading(fig, title, note)
    fig.canvas.draw()
    for i, q in enumerate(order):
        _bar(ax, i, push[q], WITH if push[q] * expected.get(q, 0) < 0 else WITHOUT)
        right = push[q] >= 0
        text = show.format(push[q])
        ax.annotate(text if text.strip("+-0.") else "0", (push[q], i), xytext=(5 if right else -5, 0), textcoords="offset points", va="center", ha="left" if right else "right", color=INK)
    plt.show()


def correlation(data, names, title):
    """Which measurements move together. Blue: one goes up when the other goes down. Red: they go up together."""
    table = data.corr(method="spearman")
    labels = [names.get(c, c) for c in table]
    side = 0.42 * len(labels) + 2.2
    fig, ax = plt.subplots(figsize=(side + 0.8, side))
    image = ax.imshow(table, cmap=BLUE_RED, vmin=-1, vmax=1)
    ax.set(xticks=range(len(labels)), yticks=range(len(labels)), yticklabels=labels)
    ax.set_xticklabels(labels, rotation=45, ha="right")
    ax.grid(False)
    ax.spines["bottom"].set_visible(False)
    if len(labels) <= 13:
        for i in range(len(labels)):
            for j in range(len(labels)):
                v = table.iloc[i, j]
                if i != j and abs(v) >= 0.3:
                    ax.text(j, i, f"{v:.1f}", ha="center", va="center", fontsize=8, color="white" if abs(v) > 0.75 else INK)
    fig.colorbar(image, ax=ax, shrink=0.6, ticks=[-1, 0, 1]).outline.set_visible(False)
    _heading(fig, title)
    plt.show()


def compare_models(results, chosen, measure, title, note=""):
    """Every model that was tried. The line shows how much the score changed between the test rounds."""
    order = sorted(results, key=lambda name: np.mean(results[name]), reverse=True)
    fig, ax = plt.subplots(figsize=(7.5, 0.36 * len(order) + 1.2))
    for i, name in enumerate(order):
        mean, spread = np.mean(results[name]), np.std(results[name])
        colour = WITHOUT if name == chosen else QUIET
        ax.plot([mean - spread, min(mean + spread, 1)], [i, i], color=colour, linewidth=1.6)
        ax.scatter(mean, i, s=70, color=colour, edgecolor="white", linewidth=1.5, zorder=3)
        ax.annotate(f"{mean:.3f}", (mean, i), xytext=(0, 8), textcoords="offset points", ha="center", fontsize=9, color=INK)
    ax.set(ylim=(len(order) - 0.4, -0.8), yticks=range(len(order)), yticklabels=order, xlabel=measure)
    ax.grid(axis="y", visible=False)
    ax.grid(axis="x", visible=True)
    ax.tick_params(axis="y", colors=INK)
    _heading(fig, title, note)
    plt.show()


def test_result(truth, score, cutoff, groups, title):
    """Left: right and wrong answers on the test people. Right: the ROC curve."""
    from sklearn.metrics import confusion_matrix, roc_auc_score, roc_curve

    truth, score = np.asarray(truth), np.asarray(score)
    fig, (left, right) = plt.subplots(1, 2, figsize=(8.6, 3.5), width_ratios=[1, 1.1])
    counts = confusion_matrix(truth, score >= cutoff)
    left.imshow(counts / counts.sum(axis=1, keepdims=True), cmap=BLUES, vmin=0, vmax=1)
    for i in range(2):
        for j in range(2):
            share = counts[i, j] / counts[i].sum()
            left.text(j, i, f"{counts[i, j]}", ha="center", va="center", fontsize=17, color="white" if share > 0.45 else INK)
    left.set(xticks=[0, 1], yticks=[0, 1], xticklabels=groups, yticklabels=groups, xlabel="What the model said", ylabel="What is true")
    left.set_title("Right and wrong answers")
    left.grid(False)
    left.spines["bottom"].set_visible(False)
    false_alarms, found, _ = roc_curve(truth, score)
    right.plot([0, 1], [0, 1], color=SOFT, linewidth=1.1, linestyle=(0, (6, 4)))
    right.annotate("guessing, 0.50", (0.62, 0.62), xytext=(6, -12), textcoords="offset points", color=SOFT, fontsize=9)
    right.plot(false_alarms, found, color=WITHOUT)
    right.annotate(f"this model, {roc_auc_score(truth, score):.3f}", (0.36, 0.76), color=INK)
    right.set(xlim=(-0.01, 1), ylim=(0, 1.02), xlabel="False alarms", ylabel="Found, of those who have it")
    right.set_title("ROC curve")
    for axis in (right.xaxis, right.yaxis):
        axis.set_major_formatter(lambda v, _: f"{v * 100:.0f}%")
    _heading(fig, title)
    plt.show()


def overlay(picture, heat):
    """The scan with the areas that counted most in colour, drawn the same way as on the website."""
    big = Image.fromarray(np.asarray(heat, "float32")).resize(picture.shape[::-1], Image.BILINEAR)
    h = np.clip(np.asarray(big), 0, 1)[..., None]
    colour = np.clip(1.5 - np.abs(4 * h - np.array([3.0, 2.0, 1.0])), 0, 1) * 255
    return (picture[..., None] * (1 - 0.55 * h) + colour * 0.55 * h).astype("uint8")


def pictures(images, labels, title, note="", per_row=5, bounds=(0, 255)):
    """A grid of scans, each with a short label above it."""
    rows = -(-len(images) // per_row)
    fig, axes = plt.subplots(rows, per_row, figsize=(1.85 * per_row, 2.1 * rows + 0.5), squeeze=False)
    for ax in axes.flat:
        ax.axis("off")
    for ax, image, label in zip(axes.flat, images, labels):
        ax.imshow(image, cmap="gray", vmin=bounds[0], vmax=bounds[1])
        ax.set_title(label, fontsize=9, fontweight="normal")
    _heading(fig, title, note)
    plt.show()


def average_pictures(normal, ill, title, note=""):
    """The average picture of each group, and where the two differ. Red: brighter when ill. Blue: darker when ill."""
    fig, axes = plt.subplots(1, 3, figsize=(8.4, 3.2))
    difference = ill - normal
    most = np.abs(difference).max()
    for ax, picture, label in zip(axes, (normal, ill), ("Normal, average", "Pneumonia, average")):
        ax.imshow(picture, cmap="gray", vmin=0, vmax=255)
        ax.set_title(label, fontsize=10)
    shown = axes[2].imshow(difference, cmap=BLUE_RED, vmin=-most, vmax=most)
    axes[2].set_title("Difference", fontsize=10)
    for ax in axes:
        ax.axis("off")
    fig.colorbar(shown, ax=axes[2], shrink=0.75, ticks=[-round(most), 0, round(most)]).outline.set_visible(False)
    _heading(fig, title, note)
    plt.show()


def learning(rounds, title, note=""):
    """How far off the network was after every round, on the pictures it learns from and on others."""
    fig, ax = plt.subplots(figsize=(7.5, 2.9))
    steps = np.arange(1, len(rounds) + 1)
    for column, colour, name in (("loss", QUIET, "pictures it learns from"), ("val_loss", WITHOUT, "other pictures")):
        ax.plot(steps, rounds[column], color=colour, marker="o", markersize=6, markeredgecolor="white", label=name)
        ax.annotate(f"{rounds[column].iloc[-1]:.2f}", (steps[-1], rounds[column].iloc[-1]), xytext=(9, 0), textcoords="offset points", va="center", color=INK)
    ax.set(xticks=steps, xlabel="Round", ylabel="Error (loss)", ylim=(0, None), xlim=(0.9, len(rounds) + 0.25))
    fig.legend(loc="outside lower left", ncols=2)
    _heading(fig, title, note)
    plt.show()


def effects(contributions, answers, names, title, most=12):
    """SHAP values of many people. A dot is one person; right raises the result, left lowers it."""
    contributions, answers = np.asarray(contributions, float), np.asarray(answers, float)
    order = np.argsort(-np.abs(contributions).mean(axis=0))[:most]
    fig, ax = plt.subplots(figsize=(8, 0.4 * len(order) + 1.3))
    shake = np.random.default_rng(0)
    for i, column in enumerate(order):
        value = answers[:, column]
        spread = np.nanmax(value) - np.nanmin(value)
        shade = np.where(np.isnan(value), 0.5, (value - np.nanmin(value)) / (spread or 1))
        dots = ax.scatter(contributions[:, column] * 100, i + shake.uniform(-0.28, 0.28, len(value)), c=shade, cmap=VALUE, vmin=0, vmax=1, s=13, linewidth=0)
    ax.axvline(0, color=AXIS, linewidth=1)
    ax.set(ylim=(len(order) - 0.4, -0.6), yticks=range(len(order)), yticklabels=[names[c] for c in order], xlabel="Change in the result, in percentage points")
    ax.grid(axis="y", visible=False)
    ax.grid(axis="x", visible=True)
    ax.tick_params(axis="y", colors=INK)
    bar = fig.colorbar(dots, ax=ax, ticks=[0, 1], shrink=0.7, aspect=24)
    bar.ax.set_yticklabels(["low\nanswer", "high\nanswer"])
    bar.outline.set_visible(False)
    _heading(fig, title)
    plt.show()


def one_person(contributions, base, names, title, most=8):
    """How one person's result adds up, starting from the average person."""
    contributions = np.asarray(contributions, float) * 100
    order = np.argsort(-np.abs(contributions))
    shown, rest = order[:most], contributions[order[most:]].sum()
    steps = [(names[i], contributions[i]) for i in shown] + ([("Everything else", rest)] if len(order) > most else [])
    fig, ax = plt.subplots(figsize=(8, 0.36 * (len(steps) + 2) + 0.9))
    at = base * 100
    ax.scatter(at, 0, s=60, color=SOFT, zorder=3)
    ax.annotate(f"average person, {at:.0f}%", (at, 0), xytext=(8, 0), textcoords="offset points", va="center", color=INK)
    for i, (_, change) in enumerate(steps, start=1):
        ax.plot([at, at], [i - 1, i], color=AXIS, linewidth=1, zorder=1)
        ax.barh(i, change, left=at, height=0.56, color=WITH if change > 0 else WITHOUT, zorder=2)
        at += change
        ax.annotate(f"{change:+.0f}", (max(at, at - change), i), xytext=(5, 0), textcoords="offset points", va="center", color=INK)
    end = len(steps) + 1
    ax.plot([at, at], [end - 1, end], color=AXIS, linewidth=1, zorder=1)
    ax.scatter(at, end, s=80, color=INK, zorder=3)
    ax.annotate(f"this person, {at:.0f}%", (at, end), xytext=(8, 0), textcoords="offset points", va="center", weight="semibold")
    ax.set(ylim=(end + 0.6, -0.6), yticks=range(end + 1), yticklabels=["Start"] + [name for name, _ in steps] + ["Result"])
    reached = base * 100 + np.concatenate([[0], np.cumsum([change for _, change in steps])])
    ax.set_xlim(reached.min() - 4, reached.max() + 22)
    ax.set_xticks([tick for tick in range(0, 101, 10) if reached.min() - 4 <= tick <= reached.max() + 22])
    ax.xaxis.set_major_formatter(lambda v, _: f"{v:.0f}%")
    ax.grid(axis="y", visible=False)
    ax.grid(axis="x", visible=True)
    ax.tick_params(axis="y", colors=INK)
    _heading(fig, title, "Orange raises the result, blue lowers it.")
    plt.show()
