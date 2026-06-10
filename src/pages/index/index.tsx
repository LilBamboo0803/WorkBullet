import { useState, useEffect } from 'react';
import { View, Text } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { Plus, Calendar, Sparkles, FileText, Trash2 } from 'lucide-react-taro';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';

// --- Types ---
interface WorkRecord {
  id: string;
  project_name: string;
  work_type: string;
  quadrant: string;
  work_content: string;
  record_date: string;
  created_at: string;
}

interface WeeklyReportItem {
  quadrant: string;
  records: WorkRecord[];
  count: number;
}

interface WeeklyReport {
  start_date: string;
  end_date: string;
  items: WeeklyReportItem[];
  total_count: number;
}

const WORK_TYPES = ['工作会议', '产品设计', '开发需求', '创新工作'] as const;

const QUADRANTS = [
  { key: 'Q1', label: '重要且紧急', desc: '立即处理', color: 'bg-red-500', textColor: 'text-red-600', bgColor: 'bg-red-50' },
  { key: 'Q2', label: '重要不紧急', desc: '制定计划', color: 'bg-blue-500', textColor: 'text-blue-600', bgColor: 'bg-blue-50' },
  { key: 'Q3', label: '紧急不重要', desc: '委托他人', color: 'bg-amber-500', textColor: 'text-amber-600', bgColor: 'bg-amber-50' },
  { key: 'Q4', label: '不紧急不重要', desc: '尽量不做', color: 'bg-gray-400', textColor: 'text-gray-500', bgColor: 'bg-gray-50' },
] as const;

const QUADRANT_LABEL_MAP: Record<string, string> = {
  Q1: '重要且紧急',
  Q2: '重要不紧急',
  Q3: '紧急不重要',
  Q4: '不紧急不重要',
};

const STORAGE_KEY = 'work_records';

// --- Helpers ---
function getTodayStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}.${m}.${day}`;
}

function getWeekDayLabel(dateStr: string): string {
  const days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const d = new Date(dateStr);
  return days[d.getDay()];
}

function formatDisplayDate(dateStr: string): string {
  return `${formatDate(dateStr)} ${getWeekDayLabel(dateStr)}`;
}

function getWorkTypeBadgeVariant(type: string): 'default' | 'secondary' | 'outline' | 'destructive' {
  switch (type) {
    case '工作会议': return 'default';
    case '产品设计': return 'secondary';
    case '开发需求': return 'outline';
    case '创新工作': return 'destructive';
    default: return 'outline';
  }
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
}

function getWeekRange(dateStr: string): { start: string; end: string } {
  const d = new Date(dateStr);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(d);
  monday.setDate(d.getDate() + diff);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  const fmt = (dt: Date) => {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const dayNum = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${dayNum}`;
  };
  return { start: fmt(monday), end: fmt(sunday) };
}

// --- Local Storage CRUD ---
function getAllRecords(): WorkRecord[] {
  try {
    const data = Taro.getStorageSync(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

function saveAllRecords(records: WorkRecord[]) {
  Taro.setStorageSync(STORAGE_KEY, JSON.stringify(records));
}

function addRecord(record: WorkRecord): void {
  const records = getAllRecords();
  records.unshift(record);
  saveAllRecords(records);
}

function deleteRecord(id: string): void {
  const records = getAllRecords().filter((r) => r.id !== id);
  saveAllRecords(records);
}

function getRecordsByDate(dateStr: string): WorkRecord[] {
  return getAllRecords().filter((r) => r.record_date === dateStr);
}

function generateWeeklyReport(dateStr: string): WeeklyReport {
  const { start, end } = getWeekRange(dateStr);
  const allRecords = getAllRecords().filter((r) => r.record_date >= start && r.record_date <= end);

  const items: WeeklyReportItem[] = ['Q1', 'Q2', 'Q3', 'Q4'].map((quadrant) => {
    const records = allRecords.filter((r) => r.quadrant === quadrant);
    return { quadrant, records, count: records.length };
  });

  return {
    start_date: start,
    end_date: end,
    items,
    total_count: allRecords.length,
  };
}

const IndexPage = () => {
  // --- State ---
  const [records, setRecords] = useState<WorkRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeQuadrant, setActiveQuadrant] = useState('Q1');
  const [activeView, setActiveView] = useState<'daily' | 'weekly'>('daily');
  const [weeklyReport, setWeeklyReport] = useState<WeeklyReport | null>(null);
  const [showAddDialog, setShowAddDialog] = useState(false);

  // Form state
  const [formProjectName, setFormProjectName] = useState('');
  const [formWorkType, setFormWorkType] = useState('');
  const [formQuadrant, setFormQuadrant] = useState('Q1');
  const [formWorkContent, setFormWorkContent] = useState('');

  const today = getTodayStr();

  // --- Data Loading ---
  const loadTodayRecords = () => {
    setLoading(true);
    const data = getRecordsByDate(today);
    setRecords(data);
    setLoading(false);
  };

  const loadWeeklyReport = () => {
    const report = generateWeeklyReport(today);
    setWeeklyReport(report);
  };

  useEffect(() => {
    loadTodayRecords();
  }, []);

  useEffect(() => {
    if (activeView === 'weekly') {
      loadWeeklyReport();
    }
  }, [activeView]);

  // --- CRUD ---
  const handleAddRecord = () => {
    if (!formProjectName.trim() || !formWorkType || !formWorkContent.trim()) {
      Taro.showToast({ title: '请完善信息', icon: 'none' });
      return;
    }

    const record: WorkRecord = {
      id: generateId(),
      project_name: formProjectName.trim(),
      work_type: formWorkType,
      quadrant: formQuadrant,
      work_content: formWorkContent.trim(),
      record_date: today,
      created_at: new Date().toISOString(),
    };

    addRecord(record);
    Taro.showToast({ title: '已保存', icon: 'success' });
    setShowAddDialog(false);
    setFormProjectName('');
    setFormWorkType('');
    setFormQuadrant('Q1');
    setFormWorkContent('');

    loadTodayRecords();
    if (activeView === 'weekly') loadWeeklyReport();
  };

  const handleDeleteRecord = (id: string) => {
    deleteRecord(id);
    Taro.showToast({ title: '已删除', icon: 'success' });
    loadTodayRecords();
    if (activeView === 'weekly') loadWeeklyReport();
  };

  // --- Filtered Records ---
  const filteredRecords = records.filter((r) => r.quadrant === activeQuadrant);

  // --- Render Record Card ---
  const renderRecordCard = (record: WorkRecord) => (
    <Card key={record.id} className="mb-3">
      <CardContent className="p-4">
        <View className="flex items-start justify-between mb-2">
          <Text className="block text-base font-semibold text-gray-800 flex-1 mr-2">
            {record.project_name}
          </Text>
          <Badge
            variant={getWorkTypeBadgeVariant(record.work_type)}
            className="flex-shrink-0"
          >
            {record.work_type}
          </Badge>
        </View>
        <Text className="block text-sm text-gray-600 mb-2 leading-relaxed">
          {record.work_content}
        </Text>
        <View className="flex items-center justify-between">
          <View className="flex items-center gap-1">
            <Calendar size={12} color="#999" />
            <Text className="block text-xs text-gray-400">
              {formatDisplayDate(record.record_date)}
            </Text>
          </View>
          <Button
            variant="ghost"
            size="sm"
            className="h-6"
            onClick={() => handleDeleteRecord(record.id)}
          >
            <Trash2 size={14} color="#f87171" />
          </Button>
        </View>
      </CardContent>
    </Card>
  );

  // --- Render Weekly Report ---
  const renderWeeklyReport = () => {
    if (!weeklyReport) {
      return (
        <View className="p-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-20 mb-3" />
          ))}
        </View>
      );
    }

    return (
      <View className="px-4 pt-2 pb-24">
        <View className="bg-blue-50 rounded-xl p-4 mb-4">
          <View className="flex items-center gap-2 mb-1">
            <Sparkles size={18} color="#1a73e8" />
            <Text className="block text-base font-bold text-blue-700">
              周报概览
            </Text>
          </View>
          <Text className="block text-sm text-blue-500">
            {formatDate(weeklyReport.start_date)} ~ {formatDate(weeklyReport.end_date)}
          </Text>
          <Text className="block text-sm text-blue-600 mt-1">
            本周共 <Text className="font-bold">{weeklyReport.total_count}</Text> 条工作记录
          </Text>
        </View>

        {weeklyReport.items.map((item) => {
          if (item.count === 0) return null;
          const quadrantInfo = QUADRANTS.find((q) => q.key === item.quadrant);
          return (
            <View key={item.quadrant} className="mb-4">
              <View className="flex items-center gap-2 mb-2">
                <View className={`w-3 h-3 rounded-full ${quadrantInfo?.color}`} />
                <Text className="block text-base font-semibold text-gray-800">
                  {quadrantInfo?.label}（{item.count}）
                </Text>
              </View>
              {item.records.map(renderRecordCard)}
            </View>
          );
        })}

        {weeklyReport.total_count === 0 && (
          <View className="flex flex-col items-center justify-center py-16">
            <FileText size={48} color="#d1d5db" />
            <Text className="block text-gray-400 mt-3 text-sm">
              本周暂无记录
            </Text>
          </View>
        )}
      </View>
    );
  };

  // --- Render Daily View ---
  const renderDailyView = () => (
    <View className="flex-1 flex flex-col">
      {/* Date Header */}
      <View className="px-4 pt-4 pb-2">
        <Text className="block text-lg font-bold text-gray-800">
          {formatDisplayDate(today)}
        </Text>
      </View>

      {/* Quadrant Tabs */}
      <View className="px-4 mb-3">
        <View style={{ display: 'flex', flexDirection: 'row', gap: '8px' }}>
          {QUADRANTS.map((q) => (
            <View
              key={q.key}
              className={`flex-1 flex flex-col items-center py-2 rounded-xl cursor-pointer transition-all ${
                activeQuadrant === q.key
                  ? 'bg-white shadow-sm border border-gray-100'
                  : 'bg-gray-50'
              }`}
              onClick={() => setActiveQuadrant(q.key)}
            >
              <View
                className={`w-8 h-8 rounded-full ${q.color} flex items-center justify-center mb-1`}
              >
                <Text className="block text-white text-xs font-bold">
                  {q.key}
                </Text>
              </View>
              <Text
                className={`block text-xs font-medium ${
                  activeQuadrant === q.key ? q.textColor : 'text-gray-500'
                }`}
              >
                {q.label}
              </Text>
              <Text className="block text-xs text-gray-400">
                {q.desc}
              </Text>
              <Text className="block text-xs text-gray-400 mt-0">
                {records.filter((r) => r.quadrant === q.key).length}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* Records List */}
      <View className="flex-1 px-4 pb-24">
        {loading ? (
          <View>
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24 mb-3" />
            ))}
          </View>
        ) : filteredRecords.length === 0 ? (
          <View className="flex flex-col items-center justify-center py-16">
            <FileText size={48} color="#d1d5db" />
            <Text className="block text-gray-400 mt-3 text-sm">
              暂无{QUADRANT_LABEL_MAP[activeQuadrant]}类记录
            </Text>
            <Text className="block text-gray-400 text-xs mt-1">
              点击右下角 + 开始记录
            </Text>
          </View>
        ) : (
          filteredRecords.map(renderRecordCard)
        )}
      </View>

      {/* Floating Add Button */}
      <View
        style={{
          position: 'fixed',
          bottom: 24,
          right: 20,
          zIndex: 50,
        }}
      >
        <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogTrigger asChild>
            <View className="w-14 h-14 rounded-full bg-blue-600 shadow-lg flex items-center justify-center active:scale-95 transition-transform">
              <Plus size={28} color="#fff" />
            </View>
          </DialogTrigger>
          <DialogContent>
            <DialogTitle>
              <Text className="block text-lg font-bold text-gray-800 mb-1">
                添加工作记录
              </Text>
              <Text className="block text-xs text-gray-400 mb-3">
                {formatDisplayDate(today)}
              </Text>
            </DialogTitle>

            {/* Project Name */}
            <View className="mb-3">
              <Text className="block text-sm font-medium text-gray-700 mb-1">
                项目名称
              </Text>
              <View className="bg-gray-50 rounded-xl px-3 py-2">
                <Input
                  className="w-full bg-transparent text-sm"
                  placeholder="输入项目名称"
                  value={formProjectName}
                  onInput={(e) => setFormProjectName(e.detail.value)}
                />
              </View>
            </View>

            {/* Work Type */}
            <View className="mb-3">
              <Text className="block text-sm font-medium text-gray-700 mb-1">
                工作类型
              </Text>
              <View style={{ display: 'flex', flexDirection: 'row', gap: '6px', flexWrap: 'wrap' }}>
                {WORK_TYPES.map((type) => (
                  <View
                    key={type}
                    className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                      formWorkType === type
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                    onClick={() => setFormWorkType(type)}
                  >
                    {type}
                  </View>
                ))}
              </View>
            </View>

            {/* Quadrant Selection */}
            <View className="mb-3">
              <Text className="block text-sm font-medium text-gray-700 mb-1">
                四象限分类
              </Text>
              <View style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {QUADRANTS.map((q) => (
                  <View
                    key={q.key}
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium cursor-pointer transition-colors ${
                      formQuadrant === q.key
                        ? `${q.bgColor} border border-gray-200`
                        : 'bg-gray-50'
                    }`}
                    onClick={() => setFormQuadrant(q.key)}
                  >
                    <View
                      className={`w-6 h-6 rounded-full ${q.color} flex items-center justify-center flex-shrink-0`}
                    >
                      <Text className="block text-white text-xs font-bold">{q.key}</Text>
                    </View>
                    <View className="flex-1">
                      <Text
                        className={`block text-sm ${
                          formQuadrant === q.key ? q.textColor : 'text-gray-700'
                        }`}
                      >
                        {q.label}
                      </Text>
                      <Text className="block text-xs text-gray-400">{q.desc}</Text>
                    </View>
                    {formQuadrant === q.key && (
                      <View className="w-5 h-5 rounded-full bg-blue-600 flex items-center justify-center">
                        <Text className="text-white text-xs">✓</Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>
            </View>

            {/* Work Content */}
            <View className="mb-4">
              <Text className="block text-sm font-medium text-gray-700 mb-1">
                工作内容
              </Text>
              <View className="bg-gray-50 rounded-xl p-3">
                <Textarea
                  className="w-full bg-transparent text-sm"
                  style={{ width: '100%', minHeight: '80px', backgroundColor: 'transparent' }}
                  placeholder="详细描述今天的工作内容..."
                  value={formWorkContent}
                  onInput={(e) => setFormWorkContent(e.detail.value)}
                />
              </View>
            </View>

            <Button
              className="w-full"
              onClick={handleAddRecord}
            >
              <Text>保存记录</Text>
            </Button>
          </DialogContent>
        </Dialog>
      </View>
    </View>
  );

  return (
    <View className="flex flex-col h-full bg-gray-50">
      {/* View Switcher */}
      <View className="px-4 pt-3 pb-0">
        <View
          style={{
            display: 'flex',
            flexDirection: 'row',
            gap: '0',
            backgroundColor: '#f3f4f6',
            borderRadius: '10px',
            padding: '3px',
          }}
        >
          {(['daily', 'weekly'] as const).map((view) => (
            <View
              key={view}
              className={`flex-1 flex items-center justify-center py-2 rounded-lg text-sm font-medium cursor-pointer transition-all ${
                activeView === view
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-gray-500'
              }`}
              onClick={() => setActiveView(view)}
            >
              {view === 'daily' ? '日报' : '周报'}
            </View>
          ))}
        </View>
      </View>

      {/* Content */}
      {activeView === 'daily' ? renderDailyView() : renderWeeklyReport()}
    </View>
  );
};

export default IndexPage;