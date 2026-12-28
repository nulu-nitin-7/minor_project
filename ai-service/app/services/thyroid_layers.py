"""Custom Keras layers used by the FibonacciNet thyroid model.

The saved model file refers to these two classes by name, so they must exist
before it can be loaded. The attribute names (dw, pw, bn, avg_pool, max_pool)
are part of the saved weight paths: do not rename them.

Importing this module imports Keras and TensorFlow. Only thyroid.py should do
so, and only when a scan actually needs analysing.
"""
from __future__ import annotations

import keras
from keras import layers


class Avg2MaxPooling(layers.Layer):
    """Average pooling minus twice the max pooling, which emphasises edges."""

    def __init__(self, pool_size=3, strides=2, padding="same", **kwargs):
        super().__init__(**kwargs)
        self.pool_size = pool_size
        self.strides = strides
        self.padding = padding
        self.avg_pool = layers.AveragePooling2D(pool_size, strides, padding)
        self.max_pool = layers.MaxPooling2D(pool_size, strides, padding)

    def call(self, inputs):
        return self.avg_pool(inputs) - 2 * self.max_pool(inputs)

    def get_config(self):
        return {
            **super().get_config(),
            "pool_size": self.pool_size,
            "strides": self.strides,
            "padding": self.padding,
        }


class DepthwiseSeparableConv(layers.Layer):
    """Depthwise then pointwise convolution, batch norm and ReLU."""

    def __init__(self, filters, kernel_size=3, strides=1, **kwargs):
        super().__init__(**kwargs)
        self.filters = filters
        self.kernel_size = kernel_size
        self.strides = strides
        self.dw = layers.DepthwiseConv2D(kernel_size, strides, padding="same")
        self.pw = layers.Conv2D(filters, 1, strides=1)
        self.bn = layers.BatchNormalization()

    def build(self, input_shape):
        self.dw.build(input_shape)
        shape = self.dw.compute_output_shape(input_shape)
        self.pw.build(shape)
        self.bn.build(self.pw.compute_output_shape(shape))
        super().build(input_shape)

    def call(self, inputs, training=None):
        return keras.ops.relu(self.bn(self.pw(self.dw(inputs)), training=training))

    def compute_output_shape(self, input_shape):
        return self.pw.compute_output_shape(self.dw.compute_output_shape(input_shape))

    def get_config(self):
        return {
            **super().get_config(),
            "filters": self.filters,
            "kernel_size": self.kernel_size,
            "strides": self.strides,
        }


CUSTOM_OBJECTS = {
    "Avg2MaxPooling": Avg2MaxPooling,
    "DepthwiseSeparableConv": DepthwiseSeparableConv,
}
