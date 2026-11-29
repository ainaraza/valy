"""Projection service.

Places the chunks of a similarity search on a 2D graph centred on the
question. The distance to the centre is the exact cosine distance
(1 - score); only the angle comes from a projection (PCA) of the vectors, so
that chunks close to each other are drawn in the same direction. A plain 2D
PCA would distort the very distances the graph is meant to show.
"""

import math

import numpy as np


class ProjectionService:
    """Lay out vectors around a question vector."""

    def radial_layout(
        self,
        question: list[float],
        vectors: list[list[float]],
        scores: list[float],
    ) -> list[tuple[float, float]]:
        """Return one ``(x, y)`` per vector, the question being at ``(0, 0)``."""
        if not vectors:
            return []

        angles = self._angles(np.asarray(question), np.asarray(vectors))
        return [
            (
                round(max(0.0, 1 - score) * math.cos(angle), 6),
                round(max(0.0, 1 - score) * math.sin(angle), 6),
            )
            for angle, score in zip(angles, scores, strict=True)
        ]

    @staticmethod
    def _angles(question: np.ndarray, vectors: np.ndarray) -> list[float]:
        count = len(vectors)
        spread = [2 * math.pi * i / count for i in range(count)]
        if count < 3:
            return spread

        mean = vectors.mean(axis=0)
        centred = vectors - mean
        # The two first principal components of the chunk vectors.
        _, _, components = np.linalg.svd(centred, full_matrices=False)
        plane = components[:2]
        offsets = centred @ plane.T - (question - mean) @ plane.T

        angles: list[float] = []
        for (dx, dy), fallback in zip(offsets, spread, strict=True):
            if math.hypot(dx, dy) < 1e-9:
                angles.append(fallback)
            else:
                angles.append(math.atan2(dy, dx))
        return angles
