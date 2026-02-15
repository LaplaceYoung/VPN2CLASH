# VPN to Clash 配置转换指南

本项目提供一套通用的方法论，用于从各类 VPN 软件中提取配置信息，并将其转换为可用的 Clash 订阅链接或本地配置文件。

## 📚 目录

- [项目概述](#项目概述)
- [通用方法论](#通用方法论)
- [第一步：应用分析](#第一步应用分析)
- [第二步：配置定位](#第二步配置定位)
- [第三步：加密识别](#第三步加密识别)
- [第四步：解密实现](#第四步解密实现)
- [第五步：节点提取](#第五步节点提取)
- [第六步：Clash转换](#第六步clash转换)
- [第七步：订阅生成](#第七步订阅生成)
- [实战案例：青山VPN](#实战案例青山vpn)
- [常见问题](#常见问题)
- [模板参考](#模板参考)

---

## 项目概述

### 目标

从任意 VPN 客户端中提取节点配置，生成兼容 Clash/Mihomo 内核的配置文件，支持导入 Clash for Windows、Clash Verge 等客户端。

### 适用场景

- VPN 软件不再维护，但节点仍可用
- 需要在多个设备上使用相同节点
- 需要使用 Clash 的规则功能
- 需要统一管理多个 VPN 服务的节点

### 技术原理

```
VPN客户端 → 本地配置 → 解密处理 → 节点提取 → Clash格式 → 订阅链接/本地配置
```

大多数 VPN 软件将节点信息存储在本地文件中，可能采用：
- 明文存储
- 简单加密（XOR、Base64）
- 专有加密格式
- 远程订阅

---

## 通用方法论

### 工作流程

```
┌─────────────────────────────────────────────────────────────────┐
│                        VPN 配置提取流程                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│   ┌──────────────┐                                             │
│   │ 1. 应用分析   │ → 定位安装目录、查找 asar/js 源码             │
│   └──────┬───────┘                                             │
│          ↓                                                     │
│   ┌──────────────┐                                             │
│   │ 2. 配置定位   │ → 找到用户数据目录、识别配置文件               │
│   └──────┬───────┘                                             │
│          ↓                                                     │
│   ┌──────────────┐                                             │
│   │ 3. 加密识别   │ → 分析加密算法、提取密钥                      │
│   └──────┬───────┘                                             │
│          ↓                                                     │
│   ┌──────────────┐                                             │
│   │ 4. 解密实现   │ → 编写解密脚本、验证解密结果                   │
│   └──────┬───────┘                                             │
│          ↓                                                     │
│   ┌──────────────┐                                             │
│   │ 5. 节点提取   │ → 解析节点信息、统一格式                      │
│   └──────┬───────┘                                             │
│          ↓                                                     │
│   ┌──────────────┐                                             │
│   │ 6. Clash转换  │ → 生成 clash.yaml 格式                       │
│   └──────┬───────┘                                             │
│          ↓                                                     │
│   ┌──────────────┐                                             │
│   │ 7. 订阅生成   │ → 生成订阅链接或本地文件                       │
│   └──────────────┘                                             │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 第一步：应用分析

### 1.1 定位安装目录

**Windows 常见位置：**

```bash
# Electron 应用
C:\Users\{用户名}\AppData\Local\Programs\{应用名}\

# 传统安装
C:\Program Files\{应用名}\
C:\Program Files (x86)\{应用名}\

# UWP 应用
C:\Users\{用户名}\AppData\Local\Packages\{应用名}\
```

**示例（青山 VPN）：**
```bash
C:\Users\64308\AppData\Local\Programs\QingShan\
```

### 1.2 提取应用源码

**Electron 应用（.asar）：**

```bash
# 安装 asar 工具
npm install -g asar

# 解压 asar
asar extract "C:\...\resources\app.asar" ./extraction
```

**传统应用（.exe）：**
- 使用 7-Zip 直接解压
- 或使用罗宾汉等逆向工具

### 1.3 分析源码结构

查找关键文件：

```bash
# 查找配置文件相关代码
grep -r "config" ./extraction --include="*.js"
grep -r "encrypt" ./extraction --include="*.js"
grep -r "decrypt" ./extraction --include="*.js"
grep -r "password" ./extraction --include="*.js"

# 查找 API 端点
grep -r "http" ./extraction --include="*.js" | head -20

# 查找加密密钥
grep -r "key" ./extraction --include="*.js" | grep -i "encrypt\|decrypt\|crypt"
```

### 1.4 识别应用类型

| 类型 | 特征 | 处理方式 |
|------|------|----------|
| Electron | 有 `resources/app.asar` | 解压 asar，分析 JS |
| Go 语言 | 静态编译，无源码 | 抓包分析网络请求 |
| Python | `.pyc` 或 Python 特征 | 反编译 `.pyc` |
| C#/.NET | dnSpy 反编译 | 分析 DLL |

---

## 第二步：配置定位

### 2.1 查找用户数据目录

**Windows：**

```bash
# Roaming 数据（最常见）
%APPDATA%\ {应用名}\
C:\Users\{用户名}\AppData\Roaming\{应用名}\

# Local 数据
%LOCALAPPDATA%\ {应用名}\
C:\Users\{用户名}\AppData\Local\{应用名}\

# 常见 VPN 配置目录
C:\Users\{用户名}\AppData\Roaming\Clash for Windows\
C:\Users\{用户名}\AppData\Roaming\Netch\
C:\Users\{用户名}\AppData\Roaming\...
```

### 2.2 识别配置文件格式

**常见格式：**

```yaml
# YAML 格式（Clash/Mihomo）
proxies:
  - name: 节点1
    type: ss
    server: 1.2.3.4
    port: 443

# JSON 格式
{
  "servers": [
    {"name": "节点1", "host": "1.2.3.4"}
  ]
}

# Base64 编码
base64_decode("...") → XML/JSON 内容
```

### 2.3 青山 VPN 配置目录示例

```
C:\Users\64308\AppData\Roaming\QingShan\
├── config.yaml           # 主配置（明文）
├── mihomo.yaml           # Mihomo 配置（加密）
├── user.yaml             # 用户信息（加密）
├── subscribe.yaml        # 订阅信息（加密）
└── work\
    └── config.yaml       # 运行时配置，包含所有节点（加密）
```

---

## 第三步：加密识别

### 3.1 常见加密算法

| 算法 | 特征 | 识别方法 |
|------|------|----------|
| **XOR** | 输出 Base64，模式循环 | 查看源码中的异或操作 |
| **AES** | 固定长度块，PKCS7 填充 | 查看 CBC/ECB 模式代码 |
| **Base64** | 末尾 `=`，字母数字+`+/` | 直接解码测试 |
| **URL Encode** | `%XX` 格式 |  URL 解码测试 |

### 3.2 从源码提取加密逻辑

**示例：青山 VPN XOR 加密**

```javascript
// 在源码中找到的加密函数
function encrypt(text) {
  const key = "SIzLm51puIlCewdfDWCgWXQ_Kq-ST242UBEVBhKReO7guLPFH0=";
  const keyBuffer = Buffer.from(key);
  const textBuffer = Buffer.from(text);
  const result = Buffer.alloc(textBuffer.length);
  
  for (let i = 0; i < textBuffer.length; i++) {
    result[i] = textBuffer[i] ^ keyBuffer[i % keyBuffer.length];
  }
  
  return result.toString('base64');
}

function decrypt(encrypted) {
  const key = "SIzLm51puIlCewdfDWCgWXQ_Kq-ST242UBEVBhKReO7guLPFH0=";
  const keyBuffer = Buffer.from(key);
  const dataBuffer = Buffer.from(encrypted, 'base64');
  const result = Buffer.alloc(dataBuffer.length);
  
  for (let i = 0; i < dataBuffer.length; i++) {
    result[i] = dataBuffer[i] ^ keyBuffer[i % keyBuffer.length];
  }
  
  return result.toString('utf8');
}
```

### 3.3 提取加密密钥

**常见密钥位置：**

```javascript
// 硬编码在源码中
const KEY = "some-key-string";

// 从环境变量获取
const KEY = process.env.ENCRYPTION_KEY;

// 动态生成
const KEY = generateKey();
```

**查找方法：**

```bash
# 搜索常见关键词
grep -r "KEY" ./extraction --include="*.js" | grep -i "encrypt\|secret\|password"
grep -r "password" ./extraction --include="*.js" | grep -v "comment\|//"
```

---

## 第四步：解密实现

### 4.1 通用解密框架

**decrypt.js：**

```javascript
/**
 * VPN 配置通用解密模块
 */

class VPNDecryptor {
  constructor(config = {}) {
    this.algorithm = config.algorithm || 'xor';
    this.key = config.key || '';
    this.encoding = config.encoding || 'utf8';
  }

  /**
   * 设置加密密钥
   */
  setKey(key) {
    this.key = key;
    return this;
  }

  /**
   * XOR 解密
   */
  xorDecrypt(encrypted) {
    try {
      const keyBuffer = Buffer.from(this.key);
      const dataBuffer = Buffer.from(encrypted.trim(), 'base64');
      const result = Buffer.alloc(dataBuffer.length);

      for (let i = 0; i < dataBuffer.length; i++) {
        result[i] = dataBuffer[i] ^ keyBuffer[i % keyBuffer.length];
      }

      return result.toString(this.encoding);
    } catch (e) {
      console.error('XOR 解密失败:', e.message);
      return encrypted;
    }
  }

  /**
   * Base64 解密
   */
  base64Decrypt(encrypted) {
    try {
      return Buffer.from(encrypted, 'base64').toString(this.encoding);
    } catch (e) {
      console.error('Base64 解密失败:', e.message);
      return encrypted;
    }
  }

  /**
   * AES-256-CBC 解密
   */
  aesDecrypt(encrypted, iv = null) {
    try {
      const decipher = require('crypto').createDecipheriv(
        'aes-256-cbc',
        Buffer.from(this.key, 'hex'),
        iv ? Buffer.from(iv, 'hex') : Buffer.iv
      );
      
      let decrypted = decipher.update(encrypted, 'base64', this.encoding);
      decrypted += decipher.final(this.encoding);
      return decrypted;
    } catch (e) {
      console.error('AES 解密失败:', e.message);
      return encrypted;
    }
  }

  /**
   * 自动检测并解密
   */
  autoDecrypt(encrypted) {
    // 尝试 Base64
    try {
      const base64Decoded = Buffer.from(encrypted.trim(), 'base64');
      if (base64Decoded.length > 0) {
        // 尝试 XOR
        const keyBuffer = Buffer.from(this.key);
        const result = Buffer.alloc(base64Decoded.length);
        for (let i = 0; i < base64Decoded.length; i++) {
          result[i] = base64Decoded[i] ^ keyBuffer[i % keyBuffer.length];
        }
        const text = result.toString(this.encoding);
        // 验证是否为有效 JSON/YAML
        if (this.isValidFormat(text)) {
          return text;
        }
      }
    } catch (e) {}

    return encrypted;
  }

  /**
   * 验证格式
   */
  isValidFormat(text) {
    try {
      JSON.parse(text);
      return true;
    } catch (e) {}
    
    if (text.includes(':') && text.includes('proxies')) {
      return true;
    }
    
    return false;
  }

  /**
   * 解密文件
   */
  decryptFile(inputPath, outputPath) {
    const fs = require('fs');
    const encrypted = fs.readFileSync(inputPath, 'utf8');
    const decrypted = this.autoDecrypt(encrypted);
    fs.writeFileSync(outputPath, decrypted);
    return decrypted;
  }
}

module.exports = VPNDecryptor;
```

### 4.2 使用示例

```javascript
const VPNDecryptor = require('./decrypt.js');

// 青山 VPN 解密
const decryptor = new VPNDecryptor({
  algorithm: 'xor',
  key: 'SIzLm51puIlCewdfDWCgWXQ_Kq-ST242UBEVBhKReO7guLPFH0='
});

// 解密文件
decryptor.decryptFile(
  'C:\\Users\\...\\Roaming\\QingShan\\work\\config.yaml',
  'C:\\Users\\...\\Roaming\\QingShan\\work\\config.yaml.decrypted'
);

// 解密字符串
const decrypted = decryptor.autoDecrypt(encryptedString);
console.log(decrypted);
```

### 4.3 命令行工具

**decrypt-cli.js：**

```javascript
#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const VPNDecryptor = require('./decrypt.js');

const args = process.argv.slice(2);
const [input, output, key] = [args[0], args[1], args[2]];

if (!input || !output || !key) {
  console.log(`
用法: node decrypt-cli.js <输入文件> <输出文件> <密钥>

示例:
  node decrypt-cli.js config.yaml config.decrypted.yaml "your-key-here"
  `);
  process.exit(1);
}

const decryptor = new VPNDecryptor({ key });
decryptor.decryptFile(input, output);
console.log(`[✓] 已解密: ${input} → ${output}`);
```

---

## 第五步：节点提取

### 5.1 解析节点信息

从解密后的配置中提取节点列表。

**parser.js：**

```javascript
/**
 * 节点信息解析器
 */

class NodeParser {
  constructor() {
    this.supportedTypes = ['ss', 'ssr', 'vmess', 'trojan', 'socks5', 'http'];
  }

  /**
   * 解析 YAML 格式
   */
  parseYAML(content) {
    try {
      const yaml = require('js-yaml');
      const config = yaml.load(content);
      return config.proxies || [];
    } catch (e) {
      console.error('YAML 解析失败:', e.message);
      return [];
    }
  }

  /**
   * 解析 JSON 格式
   */
  parseJSON(content) {
    try {
      const config = JSON.parse(content);
      return config.servers || config.proxies || config.nodes || [];
    } catch (e) {
      console.error('JSON 解析失败:', e.message);
      return [];
    }
  }

  /**
   * 解析 Base64 编码的节点
   */
  parseBase64(base64String) {
    try {
      const decoded = Buffer.from(base64String, 'base64').toString('utf8');
      // 尝试 JSON
      try {
        const config = JSON.parse(decoded);
        return config.servers || config.proxies || [];
      } catch (e) {}
      
      // 尝试 YAML
      const yaml = require('js-yaml');
      const config = yaml.load(decoded);
      return config.proxies || [];
    } catch (e) {
      console.error('Base64 解析失败:', e.message);
      return [];
    }
  }

  /**
   * 解析 Clash 订阅格式
   */
  parseClashSubscription(content) {
    const nodes = [];
    const lines = content.split('\n');
    
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      
      try {
        const decoded = Buffer.from(trimmed, 'base64').toString('utf8');
        if (decoded.startsWith('ss://') || decoded.startsWith('trojan://')) {
          nodes.push(this.parseSingleNode(decoded));
        } else if (decoded.startsWith('vmess://')) {
          nodes.push(this.parseVmess(decoded));
        }
      } catch (e) {}
    }
    
    return nodes;
  }

  /**
   * 解析单个节点
   */
  parseSingleNode(uri) {
    // ss://base64(method:password)@server:port#name
    // trojan://password@server:port#name
    
    try {
      const url = require('url');
      const parsed = url.parse(uri);
      
      return {
        type: uri.startsWith('trojan') ? 'trojan' : 'ss',
        name: decodeURIComponent(parsed.hash?.substring(1) || 'Unnamed'),
        server: parsed.hostname,
        port: parseInt(parsed.port),
        password: parsed.auth?.password || '',
        cipher: parsed.auth?.username || 'aes-128-gcm'
      };
    } catch (e) {
      return null;
    }
  }

  /**
   * 解析 Vmess 节点
   */
  parseVmess(vmessUri) {
    try {
      const base64 = vmessUri.replace('vmess://', '');
      const config = JSON.parse(Buffer.from(base64, 'base64').toString('utf8'));
      
      return {
        type: 'vmess',
        name: config.ps || config.remark || 'Vmess',
        server: config.add,
        port: parseInt(config.port),
        uuid: config.id,
        alterId: parseInt(config.aid),
        cipher: config.type === 'none' ? 'auto' : 'aes-128-gcm'
      };
    } catch (e) {
      return null;
    }
  }

  /**
   * 统一节点格式
   */
  normalizeNode(node) {
    return {
      name: node.name || 'Unnamed',
      type: node.type || 'ss',
      server: node.server || node.host || '',
      port: node.port || 443,
      password: node.password || '',
      cipher: node.cipher || node.method || 'aes-128-gcm',
      udp: node.udp !== false,
      sni: node.sni || '',
      skip-cert-verify: node['skip-cert-verify'] || false
    };
  }

  /**
   * 自动检测格式并解析
   */
  parse(content) {
    content = content.trim();
    
    // Base64 编码的 Clash 订阅
    if (/^[A-Za-z0-9+/=]+$/.test(content.split('\n')[0]?.trim())) {
      return this.parseClashSubscription(content);
    }
    
    // JSON 格式
    if (content.startsWith('{')) {
      return this.parseJSON(content).map(n => this.normalizeNode(n));
    }
    
    // YAML 格式
    if (content.includes('proxies:')) {
      return this.parseYAML(content).map(n => this.normalizeNode(n));
    }
    
    return [];
  }
}

module.exports = NodeParser;
```

### 5.2 提取脚本

**extract-nodes.js：**

```javascript
const fs = require('fs');
const path = require('path');
const NodeParser = require('./parser.js');

class NodeExtractor {
  constructor() {
    this.parser = new NodeParser();
  }

  /**
   * 从文件提取节点
   */
  extractFromFile(filePath) {
    if (!fs.existsSync(filePath)) {
      console.error(`文件不存在: ${filePath}`);
      return [];
    }

    const content = fs.readFileSync(filePath, 'utf8');
    return this.parser.parse(content);
  }

  /**
   * 批量处理目录
   */
  processDirectory(dirPath) {
    const allNodes = [];
    
    if (!fs.existsSync(dirPath)) {
      console.error(`目录不存在: ${dirPath}`);
      return allNodes;
    }

    const files = fs.readdirSync(dirPath);
    for (const file of files) {
      const filePath = path.join(dirPath, file);
      if (fs.statSync(filePath).isFile()) {
        const nodes = this.extractFromFile(filePath);
        allNodes.push(...nodes);
        console.log(`[${file}] 提取了 ${nodes.length} 个节点`);
      }
    }

    return allNodes;
  }

  /**
   * 去重节点
   */
  deduplicate(nodes) {
    const seen = new Set();
    return nodes.filter(node => {
      const key = `${node.type}://${node.server}:${node.port}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  /**
   * 按类型分组
   */
  groupByType(nodes) {
    const groups = {};
    for (const node of nodes) {
      if (!groups[node.type]) groups[node.type] = [];
      groups[node.type].push(node);
    }
    return groups;
  }

  /**
   * 按地区分组
   */
  groupByRegion(nodes) {
    const groups = {
      '香港': [],
      '台湾': [],
      '日本': [],
      '韩国': [],
      '新加坡': [],
      '美国': [],
      '其他': []
    };

    const regionKeywords = {
      '香港': ['hk', 'hongkong', 'hong kong'],
      '台湾': ['tw', 'taiwan', 'taipei'],
      '日本': ['jp', 'japan', 'tokyo', 'osaka'],
      '韩国': ['kr', 'korea', 'seoul', 'korea'],
      '新加坡': ['sg', 'singapore', 'singapura'],
      '美国': ['us', 'usa', 'united states', 'america', 'new york', 'los angeles']
    };

    for (const node of nodes) {
      const name = node.name.toLowerCase();
      let assigned = false;
      
      for (const [region, keywords] of Object.entries(regionKeywords)) {
        if (keywords.some(kw => name.includes(kw))) {
          groups[region].push(node);
          assigned = true;
          break;
        }
      }
      
      if (!assigned) {
        groups['其他'].push(node);
      }
    }

    return groups;
  }
}

module.exports = NodeExtractor;
```

---

## 第六步：Clash转换

### 6.1 配置模板

**template.yaml：**

```yaml
# =====================================
# VPN to Clash 配置模板
# 自动生成
# =====================================

# 端口设置
mixed-port: 7890
allow-lan: true
bind-address: "*"
mode: rule
log-level: info
external-controller: 127.0.0.1:9090

# DNS 设置
dns:
  enable: true
  ipv6: true
  default-nameserver:
    - 223.5.5.5
    - 119.29.29.29
  enhanced-mode: fake-ip
  fake-ip-range: 198.18.0.1/16
  nameserver:
    - https://223.5.5.5/dns-query
    - https://120.53.53.53/dns-query
  fallback:
    - https://doh.dns.sb/dns-query
    - https://dns.cloudflare.com/dns-query
  fallback-filter:
    geoip: true
    ipcidr:
      - 240.0.0.0/4

# 代理组
proxy-groups:
  # 自动选择组（URL 测试）
  - name: 🚀 自动选择
    type: url-test
    proxies:
      - 🎮 全球直连
      - 🇭🇰 香港节点
      - 🇯🇵 日本节点
      - 🇺🇸 美国节点
      - 🇸🇬 新加坡节点
    url: "http://www.google.com/generate_204"
    interval: 300
    tolerance: 50

  # 全局直连
  - name: 🎮 全球直连
    type: select
    proxies:
      - DIRECT
      - 🚀 自动选择
    default: DIRECT

  # 地区节点组
  - name: 🇭🇰 香港节点
    type: select
    proxies:
      - 香港-01
      - 香港-02
      - 🎮 全球直连
    default: 香港-01
    url: "http://www.google.com/generate_204"
    interval: 300

  - name: 🇯🇵 日本节点
    type: select
    proxies:
      - 日本-01
      - 日本-02
      - 🎮 全球直连
    default: 日本-01

  - name: 🇺🇸 美国节点
    type: select
    proxies:
      - 美国-01
      - 美国-02
      - 🎮 全球直连
    default: 美国-01

  - name: 🇸🇬 新加坡节点
    type: select
    proxies:
      - 新加坡-01
      - 新加坡-02
      - 🎮 全球直连
    default: 新加坡-01

  # 专用代理组
  - name: 🤖 AI 服务
    type: select
    proxies:
      - 🇺🇸 美国节点
      - 🚀 自动选择
      - 🎮 全球直连
    default: 🇺🇸 美国节点

  - name: 📹 流媒体
    type: select
    proxies:
      - 🇺🇸 美国节点
      - 🇸🇬 新加坡节点
      - 🚀 自动选择
    default: 🇺🇸 美国节点

  - name: 🎮 游戏模式
    type: select
    proxies:
      - 🇭🇰 香港节点
      - 🇸🇬 新加坡节点
      - 🎮 全球直连
    default: 🇭🇰 香港节点

  # 默认代理组
  - name: 🌐 代理流量
    type: select
    proxies:
      - 🚀 自动选择
      - 🎮 全球直连
    default: 🚀 自动选择

# 节点列表（自动填充）
proxies: []

# 规则
rules:
  # ===== 国内直连 =====
  - DOMAIN-SUFFIX,cn,DIRECT
  - DOMAIN-SUFFIX,com.cn,DIRECT
  - DOMAIN-SUFFIX,net.cn,DIRECT
  - DOMAIN-SUFFIX,qq.com,DIRECT
  - DOMAIN-SUFFIX,weixin.qq.com,DIRECT
  - DOMAIN-SUFFIX,baidu.com,DIRECT
  - DOMAIN-SUFFIX,taobao.com,DIRECT
  - DOMAIN-SUFFIX,tmall.com,DIRECT
  - DOMAIN-SUFFIX,jd.com,DIRECT
  - DOMAIN-SUFFIX,alipay.com,DIRECT
  - DOMAIN-SUFFIX,bilibili.com,DIRECT
  - DOMAIN-SUFFIX,bilivideo.com,DIRECT
  - DOMAIN-SUFFIX,zhihu.com,DIRECT
  - DOMAIN-SUFFIX,douban.com,DIRECT
  - DOMAIN-SUFFIX,mi.com,DIRECT
  - DOMAIN-SUFFIX,miui.com,DIRECT
  - DOMAIN-SUFFIX,apple.com,DIRECT
  - DOMAIN-SUFFIX,microsoft.com,DIRECT
  - DOMAIN-SUFFIX,office.com,DIRECT

  # ===== AI 服务 =====
  - DOMAIN-KEYWORD,openai,🤖 AI 服务
  - DOMAIN-KEYWORD,chatgpt,🤖 AI 服务
  - DOMAIN-SUFFIX,openai.com,🤖 AI 服务
  - DOMAIN-SUFFIX,anthropic.com,🤖 AI 服务

  # ===== 流媒体 =====
  - DOMAIN-KEYWORD,netflix,📹 流媒体
  - DOMAIN-SUFFIX,netflix.com,📹 流媒体
  - DOMAIN-KEYWORD,youtube,📹 流媒体
  - DOMAIN-SUFFIX,youtube.com,📹 流媒体

  # ===== Telegram =====
  - DOMAIN-SUFFIX,telegram.org,🌐 代理流量
  - IP-CIDR,91.108.4.0/22,🌐 代理流量,no-resolve
  - IP-CIDR,91.108.8.0/22,🌐 代理流量,no-resolve
  - IP-CIDR,149.154.160.0/20,🌐 代理流量,no-resolve

  # ===== 游戏 =====
  - DOMAIN-SUFFIX,steamcommunity.com,🎮 游戏模式
  - DOMAIN-SUFFIX,steampowered.com,🎮 游戏模式

  # ===== 常用网站 =====
  - DOMAIN-KEYWORD,google,🌐 代理流量
  - DOMAIN-SUFFIX,google.com,🌐 代理流量
  - DOMAIN-KEYWORD,facebook,🌐 代理流量
  - DOMAIN-SUFFIX,facebook.com,🌐 代理流量
  - DOMAIN-KEYWORD,twitter,🌐 代理流量
  - DOMAIN-SUFFIX,twitter.com,🌐 代理流量
  - DOMAIN-KEYWORD,github,🌐 代理流量
  - DOMAIN-SUFFIX,github.com,🌐 代理流量

  # ===== GeoIP 规则 =====
  - GEOIP,CN,DIRECT
  - MATCH,🌐 代理流量

# TUN 模式
tun:
  enable: true
  stack: mixed
  dns-hijack:
    - any:53
  auto-route: true
  auto-detect-interface: true

# 配置文件设置
profile:
  store-selected: true
  store-fake-ip: true
```

### 6.2 Clash 配置文件生成器

**generate-clash.js：**

```javascript
const fs = require('fs');
const path = require('path');

class ClashGenerator {
  constructor(config = {}) {
    this.port = config.port || 7890;
    this.socksPort = config.socksPort || 7891;
    this.externalController = config.externalController || '127.0.0.1:9090';
    this.templatePath = config.template || path.join(__dirname, 'template.yaml');
  }

  /**
   * 生成 Clash 配置
   */
  generate(nodes, options = {}) {
    const template = fs.readFileSync(this.templatePath, 'utf8');
    
    // 填充节点列表
    const proxyList = this.generateProxyList(nodes);
    
    // 生成代理组
    const proxyGroups = this.generateProxyGroups(nodes);
    
    // 替换占位符
    let config = template
      .replace('mixed-port: 7890', `mixed-port: ${this.port}`)
      .replace('# 节点列表（自动填充）\nproxies: []', proxyList)
      .replace('# 代理组\nproxy-groups:', proxyGroups);
    
    return config;
  }

  /**
   * 生成节点列表
   */
  generateProxyList(nodes) {
    if (!nodes || nodes.length === 0) {
      return 'proxies: []';
    }

    let output = 'proxies:\n';
    
    for (const node of nodes) {
      output += `  - name: "${this.escapeName(node.name)}"\n`;
      output += `    type: ${node.type}\n`;
      output += `    server: ${node.server}\n`;
      output += `    port: ${node.port}\n`;
      
      if (node.type === 'ss') {
        output += `    cipher: ${node.cipher}\n`;
      }
      
      if (node.type === 'vmess') {
        output += `    uuid: ${node.uuid}\n`;
        output += `    alterId: ${node.alterId || 0}\n`;
        output += `    cipher: ${node.cipher || 'auto'}\n`;
      }
      
      if (node.password) {
        output += `    password: "${node.password}"\n`;
      }
      
      if (node.sni) {
        output += `    sni: ${node.sni}\n`;
      }
      
      if (node.skipCertVerify) {
        output += `    skip-cert-verify: true\n`;
      }
      
      output += `    udp: ${node.udp !== false}\n`;
      output += '\n';
    }

    return output;
  }

  /**
   * 生成代理组
   */
  generateProxyGroups(nodes) {
    // 按类型分组
    const groups = {
      'Shadowsocks': nodes.filter(n => n.type === 'ss'),
      'ShadowsocksR': nodes.filter(n => n.type === 'ssr'),
      'Vmess': nodes.filter(n => n.type === 'vmess'),
      'Trojan': nodes.filter(n => n.type === 'trojan'),
      'SOCKS5': nodes.filter(n => n.type === 'socks5'),
      'HTTP': nodes.filter(n => n.type === 'http')
    };

    // 按地区分组
    const regions = this.groupByRegion(nodes);

    let output = `proxy-groups:
  - name: 🚀 自动选择
    type: url-test
    proxies:
      - 🎮 全球直连
      - 🇭🇰 香港节点
      - 🇯🇵 日本节点
      - 🇺🇸 美国节点
      - 🇸🇬 新加坡节点
    url: "http://www.google.com/generate_204"
    interval: 300
    tolerance: 50

  - name: 🎮 全球直连
    type: select
    proxies:
      - DIRECT
      - 🚀 自动选择
    default: DIRECT

  - name: 🇭🇰 香港节点
    type: select
    proxies:
`;

    // 添加香港节点
    for (const node of regions['香港'].slice(0, 8)) {
      output += `      - "${this.escapeName(node.name)}"\n`;
    }
    output += `      - 🎮 全球直连\n`;
    output += `    default: ${regions['香港'][0] ? `"${this.escapeName(regions['香港'][0].name)}"` : '🎮 全球直连'}\n`;

    output += `
  - name: 🇯🇵 日本节点
    type: select
    proxies:
`;
    for (const node of regions['日本'].slice(0, 4)) {
      output += `      - "${this.escapeName(node.name)}"\n`;
    }
    output += `      - 🎮 全球直连\n`;
    output += `    default: ${regions['日本'][0] ? `"${this.escapeName(regions['日本'][0].name)}"` : '🎮 全球直连'}\n`;

    output += `
  - name: 🇺🇸 美国节点
    type: select
    proxies:
`;
    for (const node of regions['美国'].slice(0, 4)) {
      output += `      - "${this.escapeName(node.name)}"\n`;
    }
    output += `      - 🎮 全球直连\n`;
    output += `    default: ${regions['美国'][0] ? `"${this.escapeName(regions['美国'][0].name)}"` : '🎮 全球直连'}\n`;

    output += `
  - name: 🇸🇬 新加坡节点
    type: select
    proxies:
`;
    for (const node of regions['新加坡'].slice(0, 4)) {
      output += `      - "${this.escapeName(node.name)}"\n`;
    }
    output += `      - 🎮 全球直连\n`;
    output += `    default: ${regions['新加坡'][0] ? `"${this.escapeName(regions['新加坡'][0].name)}"` : '🎮 全球直连'}\n`;

    return output;
  }

  /**
   * 按地区分组
   */
  groupByRegion(nodes) {
    const groups = {
      '香港': [],
      '台湾': [],
      '日本': [],
      '韩国': [],
      '新加坡': [],
      '美国': [],
      '其他': []
    };

    const keywords = {
      '香港': ['hk', 'hongkong', 'hong kong'],
      '台湾': ['tw', 'taiwan', 'taipei'],
      '日本': ['jp', 'japan', 'tokyo', 'osaka'],
      '韩国': ['kr', 'korea', 'seoul'],
      '新加坡': ['sg', 'singapore', 'singapura'],
      '美国': ['us', 'usa', 'america', 'new york', 'los angeles']
    };

    for (const node of nodes) {
      const name = node.name.toLowerCase();
      let assigned = false;
      
      for (const [region, kws] of Object.entries(keywords)) {
        if (kws.some(kw => name.includes(kw))) {
          groups[region].push(node);
          assigned = true;
          break;
        }
      }
      
      if (!assigned) groups['其他'].push(node);
    }

    return groups;
  }

  /**
   * 转义节点名称
   */
  escapeName(name) {
    return name.replace(/"/g, '\\"');
  }

  /**
   * 保存配置
   */
  save(config, outputPath) {
    fs.writeFileSync(outputPath, config, 'utf8');
    console.log(`[✓] 已保存: ${outputPath}`);
    return outputPath;
  }
}

module.exports = ClashGenerator;
```

---

## 第七步：订阅生成

### 7.1 Base64 订阅生成

**generate-subscription.js：**

```javascript
const fs = require('fs');
const path = require('path');

class SubscriptionGenerator {
  /**
   * 生成 Base64 订阅格式
   */
  generate(nodes) {
    let content = '';

    for (const node of nodes) {
      if (node.type === 'ss') {
        const uri = `ss://${Buffer.from(`${node.cipher}:${node.password}`).toString('base64')}@${node.server}:${node.port}#${encodeURIComponent(node.name)}`;
        content += uri + '\n';
      } else if (node.type === 'trojan') {
        const uri = `trojan://${node.password}@${node.server}:${node.port}?sni=${node.sni || ''}#${encodeURIComponent(node.name)}`;
        content += uri + '\n';
      } else if (node.type === 'vmess') {
        const config = {
          v: '2',
          ps: node.name,
          add: node.server,
          port: node.port,
          id: node.uuid,
          aid: node.alterId || 0,
          net: 'tcp',
          type: 'none',
          host: node.sni || '',
          tls: node.tls ? 'tls' : ''
        };
        const uri = `vmess://${Buffer.from(JSON.stringify(config)).toString('base64')}`;
        content += uri + '\n';
      }
    }

    return Buffer.from(content).toString('base64');
  }

  /**
   * 生成 Clash Meta 订阅
   */
  generateClashMeta(nodes) {
    const generator = require('./generate-clash.js');
    const clashGen = new generator();
    const config = clashGen.generate(nodes);
    return Buffer.from(config).toString('base64');
  }

  /**
   * 保存订阅文件
   */
  save(nodes, outputPath, format = 'base64') {
    let content;
    
    if (format === 'clash') {
      const generator = require('./generate-clash.js');
      const clashGen = new generator();
      content = clashGen.generate(nodes);
    } else {
      content = this.generate(nodes);
    }
    
    fs.writeFileSync(outputPath, content, 'utf8');
    console.log(`[✓] 订阅已保存: ${outputPath}`);
    return outputPath;
  }
}

module.exports = SubscriptionGenerator;
```

---

## 实战案例：青山VPN

### 步骤概览

```bash
# 1. 提取 app.asar
asar extract "C:\...\QingShan\resources\app.asar" ./extraction

# 2. 分析加密逻辑
grep -r "encrypt\|decrypt" ./extraction --include="*.js"

# 3. 发现 XOR 加密和密钥
# 密钥: SIzLm51puIlCewdfDWCgWXQ_Kq-ST242UBEVBhKReO7guLPFH0=

# 4. 解密配置文件
node decrypt-configs.js

# 5. 提取节点
node extract-nodes.js

# 6. 生成 Clash 配置
node generate-clash.js
```

### 关键发现

| 项目 | 值 |
|------|-----|
| 应用类型 | Electron |
| 加密算法 | XOR + Base64 |
| 加密密钥 | `SIzLm51puIlCewdfDWCgWXQ_Kq-ST242UBEVBhKReO7guLPFH0=` |
| 节点数量 | 41 |
| 主要协议 | Shadowsocks |

### 输出文件

```
C:\Users\...\Roaming\QingShan\work\
├── config.yaml.decrypted      # 解密后的节点配置
├── CLASH-CONFIG-FULL.yaml     # Clash 格式配置
└── 订阅信息.txt               # Base64 订阅
```

---

## 常见问题

### Q1: 找不到加密密钥

**解决方案：**
1. 仔细检查源码中所有可能的字符串
2. 搜索 `process.env`、`window`、`localStorage`
3. 尝试常见的默认密钥
4. 使用动态分析（调试运行应用）

### Q2: 解密后内容乱码

**可能原因：**
- 错误的加密算法
- 密钥不完整
- 文件不是加密格式

**解决方案：**
1. 确认加密算法类型
2. 尝试多种解密组合
3. 检查文件头是否包含 MAGIC NUMBER

### Q3: 节点无法连接

**可能原因：**
- 节点已过期
- IP/端口已变更
- 协议不兼容

**解决方案：**
1. 在原 VPN 客户端中测试节点
2. 定期重新提取配置
3. 尝试不同地区的节点

### Q4: Clash 导入报错

**常见错误及解决：**

| 错误 | 原因 | 解决 |
|------|------|------|
| `proxy not found` | 规则引用的代理不存在 | 检查代理组名称一致性 |
| `loop detected` | 代理组循环引用 | 移除代理组间的循环引用 |
| `format invalid` | 规则格式错误 | 确保规则参数完整 |

---

## 模板参考

### A. 最小配置模板

```yaml
# 最小 Clash 配置
mixed-port: 7890
allow-lan: true
mode: rule

proxies: []

rules:
  - GEOIP,CN,DIRECT
  - MATCH,🚀 自动选择

proxy-groups:
  - name: 🚀 自动选择
    type: url-test
    proxies: []
    url: "http://www.google.com/generate_204"
```

### B. 完整配置模板

参见 `template.yaml`

### C. 多订阅模板

```yaml
# 多订阅源配置
Proxy:
  - name: "订阅A"
    type: select
    proxies: [节点列表...]
  - name: "订阅B"
    type: select
    proxies: [节点列表...]

rules:
  - DOMAIN-SUFFIX,netflix.com,📹 Netflix
    - PROXY,📹 Netflix
```

---

## 工具依赖

```json
{
  "dependencies": {
    "js-yaml": "^4.1.0"
  },
  "devDependencies": {
    "asar": "^3.2.0"
  }
}
```

安装：
```bash
npm install js-yaml
npm install -g asar
```

---

## 总结

从 VPN 软件提取 Clash 配置的核心步骤：

1. **分析应用** - 定位安装目录和源码
2. **发现加密** - 识别加密算法和密钥
3. **实现解密** - 编写解密脚本
4. **提取节点** - 解析配置获取节点列表
5. **生成配置** - 转换为 Clash 格式
6. **测试验证** - 确保节点可用

关键在于：
- 耐心分析源码结构
- 准确定位加密逻辑
- 正确实现解密算法

---

## 贡献

欢迎提交 Issue 或 Pull Request，分享你的案例和脚本。

---

**Copyright © 2026**