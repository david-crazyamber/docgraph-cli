---
name: extract-knowledge
description: 从文档中提取实体、关系和属性的完整方法。适用于通用文档知识图谱构建。
---

# SKILL: 文档知识提取

## 输入
- 一篇清洗后的 Markdown 文档
- 维度配置（suggested-dimensions.json）

## 输出格式
```json
{
  "source_file": "cleaned/xxx.md",
  "nodes": [
    {
      "id": "game:kingdom_rush",
      "label": "王国保卫战",
      "type": "game",
      "attributes": {"platform": ["iOS", "Android"]},
      "aliases": ["Kingdom Rush", "KR"]
    },
    {
      "id": "genre:tower_defense",
      "label": "塔防",
      "type": "game_genre",
      "aliases": ["tower defense", "TD"]
    }
  ],
  "edges": [
    {
      "source": "game:kingdom_rush",
      "target": "genre:tower_defense",
      "relation": "has_genre",
      "confidence": "EXTRACTED",
      "confidence_score": 1.0,
      "source_location": "类型"
    }
  ],
  "input_tokens": 0,
  "output_tokens": 0
}
```

## 提取规则

### 实体提取
- 根据 suggested-dimensions.json 中定义的实体类型进行提取
- 保留原文中的写法，不要自行统一为某个"标准名"（归一化在后续阶段做）
- 同一个实体在文中可能有多种叫法，全部作为 aliases 记录

### 关系提取
- 根据 suggested-dimensions.json 中定义的关系类型进行提取
- 标注关系的来源位置（source_location）

### 置信度标注
- **EXTRACTED**（1.0）：关系在原文中明确表述
- **INFERRED**（0.55–0.95）：合理推断，需标注具体分值
- **AMBIGUOUS**（0.1–0.3）：不确定的关系

## 注意事项
- 不要编造原文中没有的关系
- 如果不确定，标注为 AMBIGUOUS，不要省略
