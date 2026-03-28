### 适用于 EdgeOne 边缘函数的反向代理

## 功能特性

- 支持多域名映射
- 强制 HTTPS 重定向
- 反向代理到源站
- 响应缓存支持
- CORS 头部处理
- 客户端 IP 信息转发

## 配置说明

在 `main.js` 中找到 `domain_mappings` 配置：

```js
const domain_mappings = {
  'www.example.com': { // 访问域名
    origin: 'origin.example.com', // 源站 ip/端口/域名
    host: 'host.example.com', // 访问源站时使用的 Host 头（默认与origin相同）
    https: true, // 是否使用 HTTPS 访问源站
    cache: true, // 是否缓存响应，默认 false
    cacheTtl: 3600, // 缓存时间，单位为秒，默认 3600（1小时）
    ip_from: true // 是否转发客户端 IP 信息，默认 true
  }
}
```

按需求修改配置项。

## 部署步骤

### 1. 登录 EdgeOne 控制台

访问 [腾讯云 EdgeOne 控制台](https://console.cloud.tencent.com/edgeone)

### 2. 创建边缘函数

1. 进入 **边缘函数** 页面
2. 点击 **新建函数**
3. 将 `main.js` 中的代码复制到函数编辑器
4. 保存函数

### 3. 配置触发规则

1. 在函数详情页，点击 **触发规则**
2. 添加匹配条件：
   - 选择 **主机名** 匹配
   - 输入你的访问域名（如 `www.example.com`）
3. 保存触发规则

### 4. 绑定域名

确保你的域名已接入 EdgeOne：
1. 进入 **站点列表** 添加站点
2. 添加加速域名
3. 配置 DNS 解析指向 EdgeOne 提供的 CNAME 地址

### 5. 测试验证

访问配置的域名，验证反向代理是否正常工作。

## 注意事项

1. **缓存功能**：EdgeOne 边缘函数支持 Cache API，缓存会在边缘节点存储
2. **HTTPS**：访问域名需要在 EdgeOne 控制台配置 SSL 证书
3. **IP 转发**：EdgeOne 会自动添加客户端 IP 到请求头
4. **超时设置**：边缘函数执行有时间限制，请确保源站响应及时

## 与 Workers 版本的差异

| 功能 | Workers | EdgeOne |
|------|---------|---------|
| 入口方式 | addEventListener | addEventListener（相同） |
| 缓存 API | caches.default | caches.default（相同） |
| 客户端 IP | CF-Connecting-IP | X-Forwarded-For |
| 配置方式 | wrangler.toml | 控制台配置 |
