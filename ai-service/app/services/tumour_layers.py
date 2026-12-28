"""The one custom layer in the brain and breast model. Needed to load the saved file."""
from __future__ import annotations

import keras
import numpy as np
from keras import ops


class TrigConv2D(keras.layers.Layer):
    """Convolution with fixed kernels: sine for even filters, cosine for odd ones."""

    def __init__(self, filters: int, kernel_size: int, frequency: float = 1.0, **kwargs):
        super().__init__(**kwargs)
        self.filters = filters
        self.kernel_size = kernel_size
        self.frequency = frequency

    def build(self, input_shape):
        axis = np.linspace(-1, 1, self.kernel_size)
        x, y = np.meshgrid(axis, axis)
        waves = [
            (np.sin if i % 2 == 0 else np.cos)(self.frequency * (x + y))
            for i in range(self.filters)
        ]
        # (height, width, filters) -> (height, width, input channels, filters)
        kernel = np.repeat(np.stack(waves, axis=-1)[:, :, None, :], input_shape[-1], axis=2)
        self._fixed_kernel = kernel.astype("float32")
        super().build(input_shape)

    def call(self, inputs):
        return ops.conv(inputs, ops.convert_to_tensor(self._fixed_kernel), strides=1, padding="same")

    def compute_output_shape(self, input_shape):
        return (*input_shape[:-1], self.filters)

    def get_config(self):
        return {
            **super().get_config(),
            "filters": self.filters,
            "kernel_size": self.kernel_size,
            "frequency": self.frequency,
        }


CUSTOM_OBJECTS = {"TrigConv2D": TrigConv2D}