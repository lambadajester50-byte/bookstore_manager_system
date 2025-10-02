const path = require('path');
const CompressionPlugin = require('compression-webpack-plugin');

module.exports = function override(config, env) {
  // 增加性能配置，提高默认限制
  config.performance = {
    ...config.performance,
    maxAssetSize: 1024 * 1024, // 提高到1MB
    maxEntrypointSize: 1024 * 1024, // 提高到1MB
  };

  // 优化分块策略
  if (config.optimization && config.optimization.splitChunks) {
    config.optimization.splitChunks = {
      ...config.optimization.splitChunks,
      chunks: 'all',
      maxInitialRequests: 25, // 增加初始化时能够请求的最大并行数量
      maxAsyncRequests: 30, // 增加异步请求的最大并行数量
      minSize: 0, // 生成块的最小大小
      cacheGroups: {
        ...config.optimization.splitChunks.cacheGroups,
        antd: {
          name: 'chunk-antd',
          test: /[\\/]node_modules[\\/](antd|@ant-design)[\\/]/,
          priority: 20, // 设置高优先级
          chunks: 'all',
          enforce: true, // 强制创建这个chunk
        },
        vendors: {
          name: 'chunk-vendors',
          test: /[\\/]node_modules[\\/]/,
          priority: 10, // 优先级低于antd
          chunks: 'all',
        },
      },
    };
  }

  // 添加压缩插件，仅在生产环境使用
  if (env === 'production') {
    config.plugins.push(
      new CompressionPlugin({
        algorithm: 'gzip',
        test: /\.(js|css|html|svg)$/,
        threshold: 10240, // 只有大于10KB的文件才会被压缩
        minRatio: 0.8, // 只有压缩率小于这个值的资源才会被处理
      })
    );
  }

  // 对输出的chunks进行重命名，保持名称一致性
  if (config.output) {
    config.output = {
      ...config.output,
      filename: env === 'production' 
        ? 'static/js/[name].[contenthash:8].js' 
        : 'static/js/[name].js',
      chunkFilename: env === 'production' 
        ? 'static/js/[name].[contenthash:8].chunk.js' 
        : 'static/js/[name].chunk.js',
    };
  }

  return config;
}; 