import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Modal, 
  Button, 
  Tooltip, 
  Typography, 
  Card,
  Divider,
  Space,
  Progress,
  Badge,
  message,
  Tag
} from 'antd';
import { 
  GiftOutlined, 
  GiftFilled, 
  BookOutlined, 
  SmileOutlined, 
  TrophyOutlined,
  BulbOutlined,
  FireOutlined,
  StarOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined
} from '@ant-design/icons';
import '../styles/customerLayout.css';

const { Title, Text, Paragraph } = Typography;

// 有趣的书籍事实数组
const BOOK_FACTS = [
  "世界上最长的小说是《追忆似水年华》，包含超过120万字。",
  "阿加莎·克里斯蒂是世界上销量最高的作家之一，其作品销量超过20亿册。",
  "《三国演义》是中国四大名著之一，成书于14世纪。",
  "牛津大学图书馆内藏书超过1300万册，是世界上最大的大学图书馆系统。",
  "最早的印刷书籍是公元868年的《金刚经》。",
  "莎士比亚在他的作品中创造了1700多个新词汇。",
  "有科学研究表明，阅读可以减轻压力达68%。",
  "每分钟阅读300词以上就算是速读了。",
  "《哈利·波特》系列被翻译成80多种语言。",
  "亚马逊最初是作为一家在线书店开始的。",
  "纸张最初是在公元前2世纪的中国发明的。",
  "世界上最大的图书馆是美国国会图书馆，拥有超过1.7亿件藏品。",
  "中国历史上最有名的藏书楼'天一阁'已有400多年历史。",
  "据说莫言在获得诺贝尔文学奖前几乎所有作品都是用铅笔写在纸上的。",
  "《西游记》中的孙悟空原型可能来源于印度神话中的哈奴曼。",
  "《小王子》是世界上被翻译最多的书之一，仅次于《圣经》。",
  "乔治·奥威尔在写《1984》时，原本打算将书名定为《1948》，后来修改了年份。",
  "福尔摩斯探案集中经典台词'Elementary, my dear Watson'其实从未在原著中出现过。",
  "世界上最小的书只有0.07毫米宽，需用显微镜阅读。",
  "托尔金的《魔戒》系列被认为是现代奇幻文学的奠基之作。",
  "迪士尼制作的《爱丽丝梦游仙境》动画电影，让这本书成为有史以来改编最多的文学作品之一。",
  "简·奥斯汀的《傲慢与偏见》最初以匿名形式发表。",
  "乔安娜·罗琳写《哈利·波特》时，最初的手稿曾被12家出版社拒绝。",
  "古代的书籍通常是用竹简串联在一起形成的。",
  "塞万提斯的《唐吉诃德》使他被誉为西班牙文学之父。",
  "《莎士比亚全集》里没有任何舞台指示，他的剧作大多由演员自行演绎。",
  "现代电子书的概念最早可以追溯到1949年。",
  "《悲惨世界》中的冉·阿让的囚犯编号是24601，这个数字后来被多个影视作品致敬使用。",
  "世界上最贵的书是《李斯特手稿》，以5000万美元的价格被拍卖。",
  "古埃及人使用莎草纸作为书写材料，这是'纸'这个词的由来。"
];

// 随机书籍名称生成
const ADJECTIVES = ["神秘", "奇幻", "未知", "古老", "迷人", "宝贵", "失落", "珍稀", "魔法", "智慧", "传奇", "惊奇", "远古", "经典", "稀有"];
const NOUNS = ["宝藏", "秘密", "王国", "传说", "冒险", "旅程", "故事", "笔记", "地图", "钥匙", "精灵", "神话", "战役", "回忆", "秘境"];

const getRandomBookTitle = () => {
  const adjective = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  return `《${adjective}${noun}》`;
};

interface FunNotificationProps {
  style?: React.CSSProperties;
}

const FunNotification: React.FC<FunNotificationProps> = ({ style }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentFact, setCurrentFact] = useState('');
  const [showGame, setShowGame] = useState(false);
  const [gameScore, setGameScore] = useState(0);
  const [gameTarget, setGameTarget] = useState('');
  const [gameTime, setGameTime] = useState(15);
  const [isGameActive, setIsGameActive] = useState(false);
  const [difficulty, setDifficulty] = useState(1);
  const [factIndex, setFactIndex] = useState(0);
  const [animateIcon, setAnimateIcon] = useState(false);
  const gameTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [bookFound, setBookFound] = useState(false);
  const [highScore, setHighScore] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [specialItems, setSpecialItems] = useState<{position: {top: string, left: string}, type: string}[]>([]);
  const [bonusTime, setBonusTime] = useState(0);
  const [bonusPoints, setBonusPoints] = useState(0);
  const [gameLevel, setGameLevel] = useState(1);
  const [foundBooks, setFoundBooks] = useState<string[]>([]);
  const [showConfetti, setShowConfetti] = useState(false);
  const [highlightTarget, setHighlightTarget] = useState(false);
  const [targetDisabled, setTargetDisabled] = useState(false);
  const obstacleCount = useMemo(() => 5 + difficulty * 3 + gameLevel * 2, [difficulty, gameLevel]);
  
  // 随机选择一个书籍事实
  useEffect(() => {
    if (isModalOpen && !showGame) {
      showNewFact();
    }
  }, [isModalOpen]);
  
  // 定期触发图标动画
  useEffect(() => {
    const iconAnimationInterval = setInterval(() => {
      setAnimateIcon(true);
      setTimeout(() => setAnimateIcon(false), 2000);
    }, 8000);
    
    return () => clearInterval(iconAnimationInterval);
  }, []);
  
  // 点击通知图标时触发
  const handleClick = () => {
    setIsModalOpen(true);
    setShowGame(false);
    
    // 重置游戏状态
    if (gameTimerRef.current) {
      clearInterval(gameTimerRef.current);
      gameTimerRef.current = null;
    }
  };
  
  // 开始寻宝游戏
  const startGame = () => {
    // 重置游戏状态
    setShowGame(true);
    setGameTarget(getRandomBookTitle());
    setIsGameActive(true);
    setGameTime(Math.max(10, 15 - gameLevel)); // 随着等级增加减少初始时间
    setBookFound(false);
    setSpecialItems(generateSpecialItems(difficulty, gameLevel));
    setBonusTime(0);
    setBonusPoints(0);
    setShowConfetti(false);
    setHighlightTarget(false);
    setTargetDisabled(false);
    
    // 如果是从第1关开始，则重置游戏分数
    if (gameLevel === 1 && difficulty === 1) {
      setGameScore(0);
    }
    
    // 启动倒计时
    if (gameTimerRef.current) {
      clearInterval(gameTimerRef.current);
      gameTimerRef.current = null;
    }
    
    gameTimerRef.current = setInterval(() => {
      setGameTime(prevTime => {
        if (prevTime <= 1) {
          // 游戏结束
          clearInterval(gameTimerRef.current as NodeJS.Timeout);
          gameTimerRef.current = null;
          setIsGameActive(false);
          // 只显示一次失败提示
          message.error('时间到！未能找到宝藏书籍。');
          // 游戏失败后重置关卡、难度和积分
          setStreak(0);
          setGameLevel(1);
          setDifficulty(1);
          setGameScore(0); // 重置游戏积分
          return 0;
        }
        return prevTime - 1;
      });
    }, 1000);
  };
  
  const handleContinueGame = () => {
    // 完全重置游戏状态
    setBookFound(false);
    setShowConfetti(false);
    
    // 清除任何可能存在的计时器
    if (gameTimerRef.current) {
      clearInterval(gameTimerRef.current);
      gameTimerRef.current = null;
    }
    
    // 使用setTimeout确保状态更新后再启动游戏
    setTimeout(() => {
      // 确保通关粒子效果已经完全消失
      setShowConfetti(false);
      // 重新设置游戏状态
      setGameTarget(getRandomBookTitle());
      setIsGameActive(true);
      setGameTime(Math.max(10, 15 - gameLevel));
      setSpecialItems(generateSpecialItems(difficulty, gameLevel));
      setBonusTime(0);
      setBonusPoints(0);
      setHighlightTarget(false);
      setTargetDisabled(false);
      
      // 启动游戏倒计时
      gameTimerRef.current = setInterval(() => {
        setGameTime(prevTime => {
          if (prevTime <= 1) {
            clearInterval(gameTimerRef.current as NodeJS.Timeout);
            gameTimerRef.current = null;
            setIsGameActive(false);
            message.error('时间到！未能找到宝藏书籍。');
            // 游戏失败后重置关卡、难度和积分
            setStreak(0);
            setGameLevel(1);
            setDifficulty(1);
            setGameScore(0); // 重置游戏积分
            return 0;
          }
          return prevTime - 1;
        });
      }, 1000);
    }, 100);
  };
  
  // 生成特殊道具
  const generateSpecialItems = (difficultyLevel: number, level: number) => {
    const items = [];
    // 随机生成道具数量，随难度和关卡增加
    const itemCount = Math.floor(Math.random() * 3) + difficultyLevel + Math.floor(level/2);
    
    for (let i = 0; i < itemCount; i++) {
      items.push({
        position: {
          top: `${Math.random() * 85}%`,
          left: `${Math.random() * 85}%`
        },
        // 随机道具类型：时间加成、分数加成、提示、干扰
        type: ['time', 'score', 'hint', 'distract'][Math.floor(Math.random() * 4)]
      });
    }
    
    return items;
  };
  
  // 收集特殊道具
  const collectSpecialItem = (type: string, index: number) => {
    if (!isGameActive) return;
    
    const newItems = [...specialItems];
    newItems.splice(index, 1);
    setSpecialItems(newItems);
    
    // 播放收集动画效果
    try {
      // 使用更简单的音效方案，不依赖外部文件
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      // 设置不同道具的音效
      switch(type) {
        case 'time':
          // 减少时间奖励，难度越高奖励越少
          const addTime = Math.max(2, 5 - difficulty);
          setBonusTime(prev => prev + addTime);
          setGameTime(prev => prev + addTime);
          message.success(`时间 +${addTime}秒!`);
          // 时间道具的音效：低到高的音调
          oscillator.type = 'sine';
          oscillator.frequency.setValueAtTime(300, audioContext.currentTime);
          oscillator.frequency.linearRampToValueAtTime(600, audioContext.currentTime + 0.2);
          gainNode.gain.setValueAtTime(0.5, audioContext.currentTime);
          gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.3);
          break;
        case 'score':
          const addScore = difficulty * 2;
          setBonusPoints(prev => prev + addScore);
          message.success(`分数 +${addScore}!`);
          // 分数道具的音效：欢快的音调
          oscillator.type = 'triangle';
          oscillator.frequency.setValueAtTime(523.25, audioContext.currentTime); // C5
          oscillator.frequency.setValueAtTime(659.25, audioContext.currentTime + 0.1); // E5
          oscillator.frequency.setValueAtTime(783.99, audioContext.currentTime + 0.2); // G5
          gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
          gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.4);
          break;
        case 'hint':
          // 高亮目标书籍3秒
          setHighlightTarget(true);
          setTimeout(() => setHighlightTarget(false), 3000);
          message.info('提示：目标书籍已高亮显示3秒！');
          // 提示道具的音效：神秘的音调
          oscillator.type = 'sine';
          oscillator.frequency.setValueAtTime(400, audioContext.currentTime);
          oscillator.frequency.setValueAtTime(350, audioContext.currentTime + 0.15);
          oscillator.frequency.setValueAtTime(450, audioContext.currentTime + 0.3);
          gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
          gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.5);
          break;
        case 'distract':
          // 使目标书籍失去特征5秒，变得更难识别
          setTargetDisabled(true);
          setTimeout(() => setTargetDisabled(false), 5000);
          message.warning('干扰！目标书籍特征已被隐藏5秒！');
          // 干扰道具的音效：刺耳的音调
          oscillator.type = 'sawtooth';
          oscillator.frequency.setValueAtTime(300, audioContext.currentTime);
          oscillator.frequency.setValueAtTime(250, audioContext.currentTime + 0.2);
          gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
          gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.4);
          break;
      }
      
      // 连接节点并播放
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.5);
      
    } catch (error) {
      console.log('音效播放错误:', error);
    }
  };
  
  // 找到宝藏书籍
  const findBook = () => {
    if (!isGameActive) return;
    
    setBookFound(true);
    // 调整得分机制，使高等级关卡加分增长更平缓
    const baseScore = Math.floor(difficulty * Math.sqrt(gameLevel) * 2);
    const timeBonus = Math.floor(gameTime * 0.5);
    const totalScore = baseScore + timeBonus + bonusPoints;
    setGameScore(prev => prev + totalScore);
    setIsGameActive(false);
    setStreak(prev => prev + 1);
    setFoundBooks(prev => [...prev, gameTarget]);
    setShowConfetti(true);
    
    // 播放成功音效
    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.type = 'sine';
      
      // 播放成功旋律 C5-E5-G5-C6
      oscillator.frequency.setValueAtTime(523.25, audioContext.currentTime); // C5
      oscillator.frequency.setValueAtTime(659.25, audioContext.currentTime + 0.1); // E5
      oscillator.frequency.setValueAtTime(783.99, audioContext.currentTime + 0.2); // G5
      oscillator.frequency.setValueAtTime(1046.50, audioContext.currentTime + 0.3); // C6
      
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.5);
    } catch (error) {
      console.log('音效播放错误:', error);
    }
    
    // 更新最高分
    if (gameScore + totalScore > highScore) {
      setHighScore(gameScore + totalScore);
      localStorage.setItem('funNotificationHighScore', (gameScore + totalScore).toString());
      message.success('恭喜！你创造了新的高分！');
    }
    
    // 关卡升级机制
    if (streak >= 2 && streak % 2 === 0) {
      const newLevel = gameLevel + 1;
      setGameLevel(newLevel);
      message.info(`恭喜！你已晋升到第${newLevel}关！`);
    }
    
    // 增加难度 - 最高到5级
    if (streak >= 3 && streak % 3 === 0) {
      const newDifficulty = Math.min(difficulty + 1, 5);
      setDifficulty(newDifficulty);
      message.info(`难度增加到${newDifficulty}级！挑战更高级别！`);
    }
    
    if (gameTimerRef.current) {
      clearInterval(gameTimerRef.current);
      gameTimerRef.current = null;
    }
    
    // 显示游戏胜利特效
    setTimeout(() => setShowConfetti(false), 3000);
  };
  
  // 在组件挂载时从localStorage读取最高分
  useEffect(() => {
    const savedHighScore = localStorage.getItem('funNotificationHighScore');
    if (savedHighScore) {
      setHighScore(parseInt(savedHighScore));
    }
    
    return () => {
      if (gameTimerRef.current) {
        clearInterval(gameTimerRef.current);
      }
    };
  }, []);
  
  // 显示新的书籍事实
  const showNewFact = () => {
    // 确保不重复显示同一个事实
    let newIndex = (factIndex + 1) % BOOK_FACTS.length;
    setFactIndex(newIndex);
    setCurrentFact(BOOK_FACTS[newIndex]);
  };
  
  // 渲染寻宝游戏
  const renderTreasureGame = () => {
    return (
      <div style={{ textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <Title level={4} style={{ margin: 0 }}>书籍寻宝游戏</Title>
            <div className={streak >= 2 && streak % 2 === 0 ? 'level-up-animation' : ''} style={{ 
              marginLeft: 12, 
              fontSize: 14, 
              color: '#1890ff',
              padding: '2px 8px',
              borderRadius: '10px',
              backgroundColor: 'rgba(24, 144, 255, 0.1)'
            }}>
              第{gameLevel}关
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <Text strong style={{ marginRight: 12 }}>难度</Text>
            <Badge 
              count={difficulty} 
              color="#faad14"
              style={{ marginLeft: 0 }}
              title={`当前难度: ${difficulty}`}
            />
          </div>
        </div>
        
        <Paragraph>
          寻找这本珍贵的书籍: <Text strong style={{ color: '#faad14' }}>{gameTarget}</Text>
        </Paragraph>
        
        <div style={{ marginBottom: 16 }}>
          <Progress 
            percent={gameTime / (15 + Math.min(5, gameLevel - 1) + bonusTime) * 100} 
            status={gameTime < 5 ? "exception" : "active"}
            format={() => `${gameTime}秒`}
            strokeColor={{
              from: '#108ee9',
              to: '#87d068',
            }}
          />
        </div>
        
        {bookFound ? (
          <div className="treasure-found-container pulsing-border flip-card" style={{
            animation: 'float 2s infinite ease-in-out, victory-pulse 2s infinite',
            padding: '16px',
            border: '1px solid #f0f0f0',
            borderRadius: '8px',
            backgroundColor: 'rgba(82, 196, 26, 0.05)',
            marginBottom: '16px',
            position: 'relative',
            overflow: 'visible',
            minHeight: '200px'
          }}>
            {showConfetti && (
              <div className="confetti-container">
                <div className="victory-shine"></div>
                {/* 使用更丰富的粒子效果，分布在整个页面 */}
                {Array.from({ length: 100 }).map((_, i) => {
                  // 更多样化的粒子尺寸
                  const size = Math.random() * 12 + 3;
                  
                  // 扩展颜色种类和透明度
                  const colors = [
                    'rgba(250, 173, 20, 0.9)', // 金色
                    'rgba(24, 144, 255, 0.9)', // 蓝色
                    'rgba(82, 196, 26, 0.9)',  // 绿色
                    'rgba(245, 34, 45, 0.9)',  // 红色
                    'rgba(114, 46, 209, 0.9)',  // 紫色
                    'rgba(235, 47, 150, 0.9)',  // 粉色
                    'rgba(250, 140, 22, 0.9)',  // 橙色
                    'rgba(160, 217, 17, 0.9)'  // 黄绿色
                  ];
                  
                  // 多样化的形状
                  const shapes = ['50%', '0%', '50% 0', '50% 50% 0 0', '0 50% 50% 0', '50% 0 0 50%', '25%'];
                  
                  // 随机在整个容器内生成初始位置
                  const initialTop = Math.random() * 120 - 30; // -30% 到 90%
                  const initialLeft = Math.random() * 120 - 10; // -10% 到 110%
                  
                  // 更多样化的动画参数
                  const fallDuration = Math.random() * 5 + 2; // 2-7秒
                  const swayDuration = Math.random() * 5 + 2; // 2-7秒
                  const rotateDuration = Math.random() * 4 + 1; // 1-5秒
                  const delay = Math.random() * 2; // 0-2秒的延迟
                  
                  return (
                    <div 
                      key={`confetti-${i}`} 
                      className="confetti-particle"
                      style={{
                        '--color': colors[Math.floor(Math.random() * colors.length)],
                        '--radius': shapes[Math.floor(Math.random() * shapes.length)],
                        '--fall-duration': `${fallDuration}s`,
                        '--sway-duration': `${swayDuration}s`,
                        '--rotate-duration': `${rotateDuration}s`,
                        '--delay': `${delay}s`,
                        width: `${size}px`,
                        height: `${size}px`,
                        left: `${initialLeft}%`,
                        top: `${initialTop}%`,
                        transform: `rotate(${Math.random() * 360}deg)`,
                        position: 'absolute',
                        zIndex: 10,
                        // 增加粒子多样性
                        opacity: Math.random() * 0.5 + 0.5,
                        boxShadow: i % 7 === 0 ? '0 0 5px rgba(255,255,255,0.5)' : 'none'
                      } as React.CSSProperties}
                    />
                  );
                })}
              </div>
            )}
            <div className="flip-card-inner">
              <Title level={4} style={{ color: '#52c41a', position: 'relative', zIndex: 20 }}>恭喜你找到了宝贵的书籍！</Title>
              <div style={{ display: 'flex', justifyContent: 'center', position: 'relative', zIndex: 20 }}>
                <StarOutlined style={{ fontSize: 32, color: '#faad14', animation: 'twinkle 1.5s infinite ease-in-out' }} />
                <GiftFilled style={{ fontSize: 64, color: '#52c41a' }} />
                <StarOutlined style={{ fontSize: 32, color: '#faad14', animation: 'twinkle 1.5s infinite ease-in-out', animationDelay: '0.5s' }} />
              </div>
              <Paragraph style={{ marginTop: 16, position: 'relative', zIndex: 20 }}>
                获得了 <Text strong style={{ color: '#faad14', fontSize: 18, animation: 'score-increase 1s' }}>{Math.floor(difficulty * Math.sqrt(gameLevel) * 2) + Math.floor(gameTime * 0.5) + bonusPoints}</Text> 分！
              </Paragraph>
              <Paragraph style={{ marginTop: 8, position: 'relative', zIndex: 20 }}>
                <Space>
                  <Button 
                    type="primary" 
                    onClick={handleContinueGame} 
                    icon={<FireOutlined />}
                  >
                    继续挑战
                  </Button>
                  <Button onClick={() => setShowGame(false)}>查看书籍趣闻</Button>
                </Space>
              </Paragraph>
            </div>
          </div>
        ) : isGameActive ? (
          <div className="treasure-game-container" style={{ 
            position: 'relative', 
            height: 300, // 增大游戏区域高度
            marginBottom: 16, 
            border: '1px dashed #d9d9d9', 
            borderRadius: 8, 
            padding: 16,
            backgroundColor: 'rgba(0, 0, 0, 0.02)',
            overflow: 'hidden'
          }}>
            {/* 随机位置的书图标，点击后得分 */}
            <Button
              type="text"
              icon={<BookOutlined style={{ 
                fontSize: targetDisabled ? 20 : 28 + difficulty * 2, 
                color: targetDisabled ? '#999' : '#faad14'
              }} />}
              className={`treasure-book ${highlightTarget ? 'highlight-target' : ''}`}
              onClick={findBook}
              style={{
                position: 'absolute',
                top: `${Math.random() * 80}%`,
                left: `${Math.random() * 80}%`,
                background: 'transparent',
                border: 'none',
                padding: 0,
                opacity: targetDisabled ? 0.6 : 1,
                animation: targetDisabled ? 'none' : `float ${2 - difficulty * 0.3}s infinite ease-in-out, twinkle 2s infinite ease-in-out`
              }}
            />
            
            {/* 特殊道具 */}
            {specialItems.map((item, index) => (
              <Button
                key={`special-${index}`}
                type="text"
                icon={item.type === 'time' 
                  ? <ClockCircleOutlined style={{ fontSize: 22, color: '#1890ff' }} /> 
                  : item.type === 'score' 
                    ? <TrophyOutlined style={{ fontSize: 22, color: '#faad14' }} />
                    : item.type === 'hint'
                      ? <BulbOutlined style={{ fontSize: 22, color: '#52c41a' }} />
                      : <CloseCircleOutlined style={{ fontSize: 22, color: '#ff4d4f' }} />
                }
                className="special-item"
                onClick={() => collectSpecialItem(item.type, index)}
                style={{
                  position: 'absolute',
                  top: item.position.top,
                  left: item.position.left,
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  zIndex: 2,
                  animation: 'pulse 1.5s infinite ease-in-out, special-item-fadeout 5s forwards',
                  animationDelay: '0s, 5s' // 5秒后开始淡出
                }}
              />
            ))}
            
            {/* 干扰项 */}
            {Array.from({ length: obstacleCount }).map((_, index) => (
              <Button
                key={index}
                type="text"
                icon={<BookOutlined style={{ 
                  fontSize: 20 + Math.random() * 8, 
                  opacity: targetDisabled && index % 5 === 0 ? 0.8 : (0.5 + Math.random() * 0.3),
                  color: index % 3 === 0 ? '#597ef7' : index % 3 === 1 ? '#73d13d' : '#ff7875'
                }} />}
                style={{
                  position: 'absolute',
                  top: `${Math.random() * 90}%`,
                  left: `${Math.random() * 90}%`,
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  animation: index % 2 === 0 ? 'float 3s infinite ease-in-out' : ''
                }}
              />
            ))}
          </div>
        ) : (
          <div style={{ marginBottom: 16 }}>
            <Card variant="borderless" className="fact-card">
              <div style={{ textAlign: 'left' }}>
                <Title level={5}>游戏规则</Title>
                <ul style={{ paddingLeft: 20 }}>
                  <li>在限定时间内找到指定的书籍</li>
                  <li>收集特殊道具获得额外加成（道具会在5秒后消失）：
                    <ul style={{ marginTop: 4 }}>
                      <li><ClockCircleOutlined style={{ color: '#1890ff' }} /> - 增加时间（随难度增加奖励减少）</li>
                      <li><TrophyOutlined style={{ color: '#faad14' }} /> - 增加分数</li>
                      <li><BulbOutlined style={{ color: '#52c41a' }} /> - 高亮目标书籍3秒</li>
                      <li><CloseCircleOutlined style={{ color: '#ff4d4f' }} /> - 干扰：隐藏目标书籍特征使其更难识别</li>
                    </ul>
                  </li>
                  <li>游戏失败后需要从第1关重新开始</li>
                  <li>连续通关每2关提升游戏关卡</li>
                  <li>每3关提升难度（最高5级难度）</li>
                  <li>随难度和关卡增加：
                    <ul>
                      <li>干扰书籍数量增加</li>
                      <li>特殊道具数量增加</li>
                      <li>初始时间减少</li>
                    </ul>
                  </li>
                </ul>
              </div>
            </Card>
            <Button 
              type="primary" 
              onClick={startGame} 
              style={{ marginTop: 16 }}
              icon={<FireOutlined />}
            >
              开始游戏
            </Button>
          </div>
        )}
        
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          marginTop: 16,
          padding: '8px 16px',
          backgroundColor: 'rgba(0, 0, 0, 0.02)',
          borderRadius: '4px'
        }}>
          <div>
            <Text>当前得分: <Text strong>{gameScore}</Text></Text>
          </div>
          <div>
            <TrophyOutlined style={{ color: '#faad14', marginRight: 4 }} />
            <Text>最高记录: <Text strong>{highScore}</Text></Text>
          </div>
          <div>
            <FireOutlined style={{ color: '#ff4d4f', marginRight: 4 }} />
            <Text>连续: <Text strong>{streak}</Text></Text>
          </div>
        </div>
        
        {foundBooks.length > 0 && (
          <div className="collected-books-container">
            <Text type="secondary" strong>收藏的书籍: </Text>
            <div style={{ 
              display: 'flex', 
              flexWrap: 'wrap', 
              gap: 8, 
              marginTop: 8 
            }}>
              {foundBooks.slice(-5).map((book, index) => (
                <Tag 
                  key={index} 
                  color={['blue', 'green', 'gold', 'purple', 'cyan'][index % 5]}
                  className="book-tag"
                >
                  {book}
                </Tag>
              ))}
              {foundBooks.length > 5 && (
                <Tag>+{foundBooks.length - 5}</Tag>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };
  
  return (
    <>
      <Tooltip title="点击探索书海宝藏！" placement="bottom">
        <div 
          className={`treasure-icon ${animateIcon ? 'animated-icon-bounce' : ''}`} 
          style={style} 
          onClick={handleClick}
        >
          <div className="treasure-glow"></div>
          <GiftOutlined className="treasure-icon-main" style={{ fontSize: 22, color: '#faad14' }} />
        </div>
      </Tooltip>
      
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <GiftFilled style={{ color: '#faad14', marginRight: 8 }} />
            <span>书海探宝</span>
          </div>
        }
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
        width={520}
      >
        {showGame ? (
          renderTreasureGame()
        ) : (
          <div>
            <Card variant="borderless" className="fact-card">
              <div style={{ display: 'flex', alignItems: 'flex-start' }}>
                <BulbOutlined style={{ 
                  fontSize: 24, 
                  color: '#1890ff', 
                  marginRight: 12, 
                  marginTop: 4,
                  animation: 'pulse 2s infinite' 
                }} />
                <div>
                  <Text strong style={{ fontSize: 16 }}>你知道吗？</Text>
                  <Paragraph style={{ marginTop: 8 }}>{currentFact}</Paragraph>
                </div>
              </div>
            </Card>
            
            <div style={{ marginTop: 16, display: 'flex', justifyContent: 'space-between' }}>
              <Button onClick={showNewFact} icon={<BulbOutlined />}>再来一条</Button>
              <Button type="primary" onClick={() => setShowGame(true)} icon={<GiftOutlined />}>
                开始寻宝游戏
              </Button>
            </div>
            
            {highScore > 0 && (
              <div style={{ marginTop: 16, textAlign: 'center' }}>
                <Text type="secondary">
                  <TrophyOutlined style={{ color: '#faad14', marginRight: 4 }} />
                  你的寻宝游戏最高分：{highScore}
                </Text>
              </div>
            )}
            
          </div>
        )}
      </Modal>
    </>
  );
};

export default FunNotification; 