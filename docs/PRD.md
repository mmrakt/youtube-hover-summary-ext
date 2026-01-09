
# Project: youtube-hover-summary

## 1. Product Requirements Document (PRD)

### 1.1 プロダクト概要

**youtube-hover-summary** は、YouTubeのサムネイルにカーソルを合わせるだけで、動画の中身をAIが要約しポップアップ表示するChrome拡張機能です。「動画を開く前に内容を把握する」ことで、エンジニアや情報感度の高いユーザーが「釣りタイトル」や「冗長な動画」に時間を奪われるのを防ぎます。

### 1.2 ターゲットユーザー

* 技術情報のキャッチアップ効率を最大化したいソフトウェアエンジニア。
* ニュースや教育系コンテンツを効率的に選別したいユーザー。

### 1.3 コア機能要件 (MVP)

1. **Hover & Summarize**: YouTubeの一覧画面（ホーム、登録チャンネル、検索結果）でサムネイルにホバーすると要約を開始する。
2. **Streaming UI**: AIの生成テキストを待つのではなく、生成された文字から順次表示し、ユーザーの体感待ち時間を極小化する。
3. **Multi-LLM Support**:
* ユーザーは設定画面で自身のAPIキーを入力する。
* OpenAI (GPT-4o-mini等) と Google Gemini (Gemini 1.5 Flash等) を選択可能にする。


4. **Smart Caching**:
* 一度生成した要約はブラウザのローカルストレージに保存。
* 次回以降のホバー時はAPIを消費せず即座に表示する。


5. **Manual Refresh**: キャッシュ済みだが内容を再生成したい場合、UI上のボタンから強制再要約を可能にする。

### 1.4 UX/非機能要件

* **Zero Layout Shift**: YouTube本来のUIレイアウトを一切崩さない（Shadow DOMの利用）。
* **Debounce Control**: マウスが通過しただけの誤操作を防ぐため、ホバー後 `1000ms` 〜 `1500ms` 滞留した場合のみトリガーする。
* **Security**: APIキーは `chrome.storage.local` (暗号化はされないがサンドボックス化される) に保存し、外部へ漏洩させない。

---

## 2. Technical Architecture

### 2.1 Technology Stack

| Layer | Technology | Version / Note |
| --- | --- | --- |
| **Extension Fx** | **WXT** | Next-gen Framework. HMR対応, Manifest V3最適化 |
| **Frontend Fx** | **Svelte** | **v5 (Runes)**. 高速なDOM更新と強力なReactivity |
| **Styling** | **Tailwind CSS** | Shadow DOM内でのスタイリング管理 |
| **UI Components** | **shadcn-svelte** | Bits UIベースのアクセシブルなコンポーネント |
| **Markdown** | **marked** | 軽量Markdownパーサー |
| **State Mgmt** | **Svelte Runes** | `$state`, `$effect` によるストリーミング制御 |

Other

- Linter/Formatter: Biome
- Test: Vitest

### 2.2 System Architecture Diagram

Content Script（UI）とBackground Script（Logic）を明確に分離し、`Port` を用いたストリーミング通信を行います。

```mermaid
sequenceDiagram
    participant User
    participant SvelteUI as Content Script (Svelte 5)
    participant BG as Background (Service Worker)
    participant YT as YouTube (Transcript)
    participant LLM as AI Provider (OpenAI/Gemini)
    participant Store as Storage (Cache/Settings)

    User->>SvelteUI: Hover Thumbnail (1.5s)
    SvelteUI->>BG: Connect Port ("summary-stream")
    SvelteUI->>BG: Post Message { videoId }

    BG->>Store: Check Cache
    alt Cache Hit
        Store-->>BG: Summary Text
        BG-->>SvelteUI: Stream Chunk (Full Text)
        BG-->>SvelteUI: Message DONE
    else Cache Miss
        BG-->>SvelteUI: Message STATUS ("Fetching transcript...")
        BG->>YT: Fetch Caption Data
        YT-->>BG: Transcript Text
        
        BG-->>SvelteUI: Message STATUS ("AI Thinking...")
        BG->>LLM: Stream Generate Request
        
        loop Stream Chunks
            LLM-->>BG: Chunk ("A")
            BG-->>SvelteUI: Message CHUNK ("A")
            LLM-->>BG: Chunk ("B")
            BG-->>SvelteUI: Message CHUNK ("B")
        end
        
        BG->>Store: Save Complete Summary
        BG-->>SvelteUI: Message DONE
    end

```

### 2.3 Directory Structure (WXT + Svelte)

```text
youtube-hover-summary/
├── .wxt/
├── entrypoints/
│   ├── background.ts       # Service Worker: 通信ハブ、LLM呼び出し
│   ├── content.ts          # Content Script: DOM監視 & Svelte Mount
│   └── options/            # 設定画面 (API Key入力)
├── components/
│   ├── ui/                 # shadcn-svelte components
│   └── SummaryCard.svelte  # メインUI。Markdown表示とSkeleton担当
├── lib/
│   ├── llm/                # Strategy PatternによるLLM実装
│   │   ├── interface.ts    # interface LLMProvider
│   │   ├── openai.ts
│   │   ├── gemini.ts
│   │   └── factory.ts
│   └── youtube.ts          # 字幕取得ロジック (unofficial hack)
├── utils/
│   └── storage.ts          # WXT Storage Utilities
├── wxt.config.ts           # Tailwind & Shadow DOM設定
└── tailwind.config.js

```

### 2.4 Data Models & Interface

#### LLM Provider Interface (Strategy Pattern)

複数のAIプロバイダーを切り替えるためのインターフェース定義です。

```typescript
// lib/llm/interface.ts
export interface LLMProvider {
  /**
   * 字幕テキストを受け取り、要約をストリーミング生成する
   * @param transcript 動画の字幕全文
   * @param onChunk トークン生成ごとに呼ばれるコールバック
   * @returns 完了時の全文
   */
  streamSummary(
    transcript: string, 
    onChunk: (chunk: string) => void
  ): Promise<string>;
}

```

#### Communication Protocol

BackgroundとContent Script間のメッセージ定義です。

```typescript
// メッセージ型定義
type StreamMessage = 
  | { type: 'STATUS'; text: string }  // 処理状態 (字幕取得中など)
  | { type: 'CHUNK'; text: string }   // 生成されたテキストの一部
  | { type: 'DONE' }                  // 完了
  | { type: 'ERROR'; message: string }; // エラー

```

---

## 3. Implementation Plan

### Phase 1: Foundation Setup

1. WXT + Svelte テンプレートの初期化。
2. Tailwind CSS の導入と `wxt.config.ts` での Shadow DOM 注入設定。
3. shadcn-svelte のセットアップ。

### Phase 2: Core Logic (Background)

1. `lib/youtube.ts`: YouTubeの動画ページHTMLから `captionTracks` を抜き出し、XML/JSONを取得・パースしてプレーンテキスト化する関数の実装。
2. `lib/llm/*`: OpenAI および Gemini のSDKを用いた `LLMProvider` の実装。
3. `entrypoints/background.ts`: `runtime.onConnect` を使用したストリーミング通信のパイプライン実装。

### Phase 3: UI & Interaction (Content)

1. `entrypoints/content.ts`: MutationObserver を使い、遅延読み込みされるサムネイル要素を検知するロジック。
2. `SummaryCard.svelte`: Svelte 5 Runes (`$state`) を用いたリアクティブなUI実装。
* ホバー → `debounce` → 通信開始。
* スケルトンスクリーン → 文字が流れるアニメーション。



### Phase 4: Settings & Polish

1. `entrypoints/options`: APIキー保存用のフォーム作成。
2. エラーハンドリング（字幕がない動画、API制限など）のUI表示。
3. アイコン作成、ストア公開準備。
