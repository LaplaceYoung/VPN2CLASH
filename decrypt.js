/**
 * VPN 配置通用解密模块
 * 
 * 支持多种加密算法：
 * - XOR
 * - AES-256-CBC
 * - Base64
 * 
 * 使用方法：
 * const Decryptor = require('./decrypt.js');
 * const decryptor = new Decryptor({ algorithm: 'xor', key: 'your-key' });
 * const decrypted = decryptor.decrypt(encryptedString);
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

class VPNDecryptor {
  constructor(config = {}) {
    this.algorithm = config.algorithm || 'xor';
    this.key = config.key || '';
    this.iv = config.iv || '';
    this.encoding = config.encoding || 'utf8';
    this.outputEncoding = config.outputEncoding || 'utf8';
  }

  /**
   * 设置加密密钥
   */
  setKey(key) {
    this.key = key;
    return this;
  }

  /**
   * 设置 IV 向量
   */
  setIV(iv) {
    this.iv = iv;
    return this;
  }

  /**
   * XOR 解密
   * 用于：青山VPN、部分自定义VPN
   */
  xorDecrypt(encrypted) {
    try {
      const keyBuffer = Buffer.from(this.key);
      const dataBuffer = Buffer.from(encrypted.trim(), 'base64');
      const result = Buffer.alloc(dataBuffer.length);

      for (let i = 0; i < dataBuffer.length; i++) {
        result[i] = dataBuffer[i] ^ keyBuffer[i % keyBuffer.length];
      }

      return result.toString(this.outputEncoding);
    } catch (e) {
      console.error('[XOR] 解密失败:', e.message);
      return null;
    }
  }

  /**
   * XOR 解密（直接输入 Buffer）
   */
  xorDecryptBuffer(dataBuffer) {
    try {
      const keyBuffer = Buffer.from(this.key);
      const result = Buffer.alloc(dataBuffer.length);

      for (let i = 0; i < dataBuffer.length; i++) {
        result[i] = dataBuffer[i] ^ keyBuffer[i % keyBuffer.length];
      }

      return result.toString(this.outputEncoding);
    } catch (e) {
      console.error('[XOR Buffer] 解密失败:', e.message);
      return null;
    }
  }

  /**
   * Base64 解密
   */
  base64Decrypt(encrypted) {
    try {
      return Buffer.from(encrypted.trim(), 'base64').toString(this.outputEncoding);
    } catch (e) {
      console.error('[Base64] 解密失败:', e.message);
      return null;
    }
  }

  /**
   * AES-256-CBC 解密
   */
  aes256CbcDecrypt(encrypted) {
    try {
      const decipher = crypto.createDecipheriv(
        'aes-256-cbc',
        Buffer.from(this.key, 'hex'),
        this.iv ? Buffer.from(this.iv, 'hex') : Buffer.alloc(16, 0)
      );

      let decrypted = decipher.update(encrypted, 'base64', this.outputEncoding);
      decrypted += decipher.final(this.outputEncoding);
      return decrypted;
    } catch (e) {
      console.error('[AES-256-CBC] 解密失败:', e.message);
      return null;
    }
  }

  /**
   * AES-128-CBC 解密
   */
  aes128CbcDecrypt(encrypted) {
    try {
      const decipher = crypto.createDecipheriv(
        'aes-128-cbc',
        Buffer.from(this.key, 'hex'),
        this.iv ? Buffer.from(this.iv, 'hex') : Buffer.alloc(16, 0)
      );

      let decrypted = decipher.update(encrypted, 'base64', this.outputEncoding);
      decrypted += decipher.final(this.outputEncoding);
      return decrypted;
    } catch (e) {
      console.error('[AES-128-CBC] 解密失败:', e.message);
      return null;
    }
  }

  /**
   * AES-256-GCM 解密
   */
  aes256GcmDecrypt(encrypted, authTag) {
    try {
      const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        Buffer.from(this.key, 'hex'),
        this.iv ? Buffer.from(this.iv, 'hex') : Buffer.alloc(12, 0)
      );
      decipher.setAuthTag(authTag ? Buffer.from(authTag, 'hex') : null);

      let decrypted = decipher.update(encrypted, 'base64', this.outputEncoding);
      decrypted += decipher.final(this.outputEncoding);
      return decrypted;
    } catch (e) {
      console.error('[AES-256-GCM] 解密失败:', e.message);
      return null;
    }
  }

  /**
   * RC4 解密
   */
  rc4Decrypt(encrypted) {
    try {
      const data = Buffer.from(encrypted.trim(), 'base64');
      const key = Buffer.from(this.key);
      const result = Buffer.alloc(data.length);

      let s = Array(256).fill(0);
      for (let i = 0; i < 256; i++) s[i] = i;

      let j = 0;
      for (let i = 0; i < 256; i++) {
        j = (j + s[i] + key[i % key.length]) % 256;
        [s[i], s[j]] = [s[j], s[i]];
      }

      let i2 = 0, j2 = 0;
      for (let k = 0; k < data.length; k++) {
        i2 = (i2 + 1) % 256;
        j2 = (j2 + s[i2]) % 256;
        [s[i2], s[j2]] = [s[j2], s[i2]];
        result[k] = data[k] ^ s[(s[i2] + s[j2]) % 256];
      }

      return result.toString(this.outputEncoding);
    } catch (e) {
      console.error('[RC4] 解密失败:', e.message);
      return null;
    }
  }

  /**
   * 暴力尝试所有算法
   */
  autoDecrypt(encrypted) {
    const results = [];

    // 尝试 Base64
    try {
      const base64Decoded = Buffer.from(encrypted.trim(), 'base64');
      if (base64Decoded.length > 0) {
        // 尝试 XOR
        if (this.key) {
          const xorResult = this.xorDecryptBuffer(base64Decoded);
          if (xorResult && this.isValidFormat(xorResult)) {
            results.push({ algorithm: 'xor', result: xorResult });
          }
        }
      }
    } catch (e) {}

    // 尝试直接 Base64 解码
    try {
      const directResult = this.base64Decrypt(encrypted);
      if (directResult && this.isValidFormat(directResult)) {
        results.push({ algorithm: 'base64', result: directResult });
      }
    } catch (e) {}

    // 尝试 AES
    if (this.key.length === 32 || this.key.length === 64) {
      try {
        const aesResult = this.aes256CbcDecrypt(encrypted);
        if (aesResult && this.isValidFormat(aesResult)) {
          results.push({ algorithm: 'aes-256-cbc', result: aesResult });
        }
      } catch (e) {}
    }

    // 返回第一个有效结果
    if (results.length > 0) {
      return results[0];
    }

    return { algorithm: null, result: null };
  }

  /**
   * 验证是否为有效格式
   */
  isValidFormat(text) {
    if (!text || text.length < 10) return false;

    try {
      // JSON 格式
      JSON.parse(text);
      return true;
    } catch (e) {}

    // YAML 格式检测
    if (text.includes('proxies:') || text.includes('rules:')) {
      return true;
    }

    // 节点格式
    if (text.includes('ss://') || text.includes('vmess://') || text.includes('trojan://')) {
      return true;
    }

    return false;
  }

  /**
   * 主解密方法
   */
  decrypt(encrypted) {
    switch (this.algorithm.toLowerCase()) {
      case 'xor':
        return this.xorDecrypt(encrypted);
      case 'base64':
        return this.base64Decrypt(encrypted);
      case 'aes-256-cbc':
        return this.aes256CbcDecrypt(encrypted);
      case 'aes-128-cbc':
        return this.aes128CbcDecrypt(encrypted);
      case 'aes-256-gcm':
        return this.aes256GcmDecrypt(encrypted);
      case 'rc4':
        return this.rc4Decrypt(encrypted);
      case 'auto':
        const auto = this.autoDecrypt(encrypted);
        return auto ? auto.result : null;
      default:
        console.error(`[Decrypt] 不支持的算法: ${this.algorithm}`);
        return null;
    }
  }

  /**
   * 解密文件
   * @param {string} inputPath - 输入文件路径
   * @param {string} outputPath - 输出文件路径
   * @returns {string|null} 解密后的内容
   */
  decryptFile(inputPath, outputPath = null) {
    if (!fs.existsSync(inputPath)) {
      console.error(`[Decrypt] 文件不存在: ${inputPath}`);
      return null;
    }

    const encrypted = fs.readFileSync(inputPath, 'utf8');
    const decrypted = this.decrypt(encrypted);

    if (decrypted) {
      if (outputPath) {
        fs.writeFileSync(outputPath, decrypted, 'utf8');
        console.log(`[Decrypt] 已保存: ${outputPath}`);
      }
      return decrypted;
    }

    console.error('[Decrypt] 解密失败');
    return null;
  }

  /**
   * 批量解密目录中的文件
   * @param {string} dirPath - 目录路径
   * @param {string} outputDir - 输出目录
   * @param {string} suffix - 输出文件后缀
   */
  decryptDirectory(dirPath, outputDir = null, suffix = '.decrypted') {
    if (!fs.existsSync(dirPath)) {
      console.error(`[Decrypt] 目录不存在: ${dirPath}`);
      return;
    }

    const files = fs.readdirSync(dirPath);
    const results = [];

    for (const file of files) {
      const inputPath = path.join(dirPath, file);
      if (fs.statSync(inputPath).isDirectory()) continue;

      const outputPath = outputDir 
        ? path.join(outputDir, file + suffix)
        : inputPath + suffix;

      const decrypted = this.decryptFile(inputPath, outputPath);
      if (decrypted) {
        results.push({ file, success: true });
        console.log(`[OK] ${file}`);
      } else {
        results.push({ file, success: false });
        console.log(`[FAIL] ${file}`);
      }
    }

    return results;
  }

  /**
   * 解密并尝试识别配置类型
   */
  decryptAndIdentify(encrypted) {
    const result = this.autoDecrypt(encrypted);
    
    if (result && result.result) {
      return {
        success: true,
        algorithm: result.algorithm,
        content: result.result,
        type: this.identifyType(result.result)
      };
    }

    return {
      success: false,
      algorithm: null,
      content: null,
      type: null
    };
  }

  /**
   * 识别配置类型
   */
  identifyType(content) {
    if (content.includes('proxies:') && content.includes('rules:')) {
      return 'clash';
    }
    if (content.includes('"servers"') || content.includes('"nodes"')) {
      return 'json';
    }
    if (content.includes('vmess://') || content.includes('ss://')) {
      return 'uri';
    }
    return 'unknown';
  }
}

/**
 * 便捷函数：快速解密 XOR 加密
 */
function xorDecrypt(encrypted, key) {
  const decryptor = new VPNDecryptor({ algorithm: 'xor', key });
  return decryptor.decrypt(encrypted);
}

/**
 * 便捷函数：快速解密 Base64
 */
function base64Decrypt(encrypted) {
  try {
    return Buffer.from(encrypted.trim(), 'base64').toString('utf8');
  } catch (e) {
    return null;
  }
}

module.exports = VPNDecryptor;
module.exports.xorDecrypt = xorDecrypt;
module.exports.base64Decrypt = base64Decrypt;

// CLI 使用
if (require.main === module) {
  const args = process.argv.slice(2);

  if (args.length < 2) {
    console.log(`
VPN 配置解密工具
用法: node decrypt.js <输入文件> <输出文件> [密钥] [算法]

示例:
  # XOR 解密
  node decrypt.js config.enc config.yaml "your-key" xor

  # Base64 解密
  node decrypt.js config.b64 config.yaml "" base64

  # 自动检测
  node decrypt.js config.enc config.yaml "your-key" auto
    `);
    process.exit(0);
  }

  const [input, output, key, algorithm] = args;
  
  const decryptor = new VPNDecryptor({
    algorithm: algorithm || 'auto',
    key: key || ''
  });

  decryptor.decryptFile(input, output);
}