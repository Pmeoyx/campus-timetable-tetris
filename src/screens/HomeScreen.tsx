import { useState } from "react";
import { Modal } from "../components/Modal";

interface HomeScreenProps {
  onStart: () => void;
  onPlaza: () => void;
  onProfile: () => void;
  hasSession: boolean;
  onResume: () => void;
  hasResult: boolean;
  onViewResult: () => void;
}

export function HomeScreen({
  onStart,
  onPlaza,
  onProfile,
  hasSession,
  onResume,
  hasResult,
  onViewResult,
}: HomeScreenProps) {
  const [showHelp, setShowHelp] = useState(false);

  return (
    <div className="home">
      <div className="home-deco home-deco-1" />
      <div className="home-deco home-deco-2" />

      <header className="home-hero">
        <p className="home-kicker">TRAE 校园生活 · 轻量网页游戏</p>
        <h1 className="home-title">
          课表<span>俄罗斯方块</span>
        </h1>
        <p className="home-sub">请朋友试读我的大学生活</p>
        <p className="home-desc">
          课程方块从第 4 列上空落下，你只知道每节课要花多少体力，却不知道这周一开始你还有多少体力。
          排完课，锁表，把手气交给隐藏体力和随机事件，看看这周能撑到第几天。
        </p>

        <div className="home-actions">
          <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
            开始新一周
          </button>
          <button type="button" className="btn btn-ghost btn-lg" onClick={onPlaza}>
            查看课表广场
          </button>
          <button type="button" className="btn btn-ghost btn-lg" onClick={onProfile}>
            个人主页
          </button>
        </div>

        {hasSession ? (
          <button type="button" className="home-resume" onClick={onResume}>
            继续上次没排完的一周 →
          </button>
        ) : null}

        {hasResult ? (
          <button type="button" className="home-resume" onClick={onViewResult}>
            查看上一局的周末结算 →
          </button>
        ) : null}

        <button type="button" className="home-help" onClick={() => setShowHelp(true)}>
          玩法说明
        </button>
      </header>

      <section className="home-cards">
        <div className="home-card">
          <span className="home-card-num">01</span>
          <h4>排课</h4>
          <p>左右切换日期，向下加速，空格锁定。重叠会弹出冲突确认，硬排要扣信誉。</p>
        </div>
        <div className="home-card">
          <span className="home-card-num">02</span>
          <h4>揭晓</h4>
          <p>锁定课表后才会翻出本周初始体力。可能是天选周，也可能是开学第一天。</p>
        </div>
        <div className="home-card">
          <span className="home-card-num">03</span>
          <h4>试课</h4>
          <p>小人按时间线跑完整周，迟到、睡着、进医院和一堆意外都会真实结算。</p>
        </div>
        <div className="home-card">
          <span className="home-card-num">04</span>
          <h4>试读</h4>
          <p>把课表当礼物送给朋友，先给第一眼评价，再试课，再给第二次评价。</p>
        </div>
      </section>

      <p className="home-disclaimer">
        本游戏内容仅为虚构，所有课程、数值与事件均不构成真实选课建议。
      </p>

      <Modal
        open={showHelp}
        title="玩法说明"
        footer={
          <button type="button" className="btn btn-primary" onClick={() => setShowHelp(false)}>
            知道了
          </button>
        }
      >
        <ul className="help-list">
          <li>电脑：← → 切换日期，↓ 加速下落，空格 / 回车锁定课程，P 暂停。</li>
          <li>手机：左右滑动选日期，向下滑动加速，点击「锁定」放下课程。</li>
          <li>课程方块上只会显示学分变化和体力变化，不会显示本周初始体力。</li>
          <li>和目标格子重叠时会弹出冲突确认，选「我可以」保留冲突并扣 5 信誉。</li>
          <li>最多 30 块课程，随时能「结束排课」进入自由课程阶段，自由课有回血的也有赚学分的。</li>
          <li>本周学分要求取你所选课程学分总和的 70%，请假、迟到、睡着导致没达标会触发教务处警告，可能被强制排课到下一周。</li>
          <li>课表可能整周落在节假日期间；排课途中偶尔会遇到一点和真实选课系统很像的小插曲。</li>
          <li>锁定课表后揭晓初始体力，随后自动开始校园地图试课。</li>
          <li>从锁定课表到周末结算是一条单向路，中途不能返回上一步，排好再锁。</li>
        </ul>
      </Modal>
    </div>
  );
}
