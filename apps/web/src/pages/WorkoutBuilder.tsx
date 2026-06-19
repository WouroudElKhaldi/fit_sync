import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import NotificationModal from '../components/NotificationModal';

type Exercise = {
  id: string;
  name: string;
  description: string;
  steps: string[];
  equipmentId: string;
  image?: string;
  muscles?: {
    muscleId: string;
    targetType: string;
    muscle: {
      id: string;
      name: string;
      category: string;
    };
  }[];
};

type WorkoutExerciseSet = {
  id: string;
  type: 'Warmup' | 'Working' | 'Failure';
  weight: string;
  reps: string;
  rest: string;
};

type WorkoutExercise = {
  id: string;
  exerciseId: string;
  name: string;
  sets: WorkoutExerciseSet[];
  notes: string;
};

const WorkoutBuilder: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const queryParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const planId = queryParams.get('planId');

  const [templateName, setTemplateName] = useState("Hypertrophy Push Day");
  const [description, setDescription] = useState("Focus on chest, shoulders, and triceps volume.");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [selectedClient, setSelectedClient] = useState("");
  const [scheduledDateTime, setScheduledDateTime] = useState(() => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });

  const [isSaving, setIsSaving] = useState(false);
  const [workoutExercises, setWorkoutExercises] = useState<WorkoutExercise[]>([]);
  // True when the loaded plan belongs to another trainer — treat it as a read-only template
  const [isTemplatePlan, setIsTemplatePlan] = useState(false);
  const [templateOwnerName, setTemplateOwnerName] = useState("");

  // Derived: weight unit of the selected client (or fallback to KG)
  const selectedClientData = clients.find((c: any) => c.id === selectedClient);
  const clientWeightUnit: string = selectedClientData?.weightUnit || 'KG';
  const defaultSetWeight = clientWeightUnit === 'KG' ? '20' : '45';

  // Modal State
  const [modalConfig, setModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type: 'info' | 'danger' | 'warning' | 'success';
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    type: 'info',
    onConfirm: () => {},
  });

  const [categories, setCategories] = useState<string[]>(["All"]);

  const closeModal = () => setModalConfig(prev => ({ ...prev, isOpen: false }));

  // Load exercises database, trainer's clients, and active workout details if editing
  useEffect(() => {
    const fetchResources = async () => {
      const token = localStorage.getItem('fitsync_token');
      const headers = { Authorization: `Bearer ${token}` };
      try {
        const [exRes, clRes, musRes] = await Promise.all([
          fetch('http://localhost:3000/exercises', { headers }),
          fetch(`http://localhost:3000/trainers/clients?trainerId=${user?.id}`, { headers }),
          fetch('http://localhost:3000/exercises/muscles', { headers })
        ]);
        
        let fetchedExercises: Exercise[] = [];
        if (exRes.ok) {
          const resData = await exRes.json();
          fetchedExercises = Array.isArray(resData) ? resData : (resData.data || []);
          setExercises(fetchedExercises);
        }

        if (musRes.ok) {
          const muscleData = await musRes.json();
          const cats = Array.from(
            new Set((muscleData as any[]).map((m: any) => m.category).filter(Boolean))
          ).sort() as string[];
          setCategories(["All", ...cats]);
        }
        
        let clientsData: any[] = [];
        if (clRes.ok) {
          clientsData = await clRes.json();
          setClients(clientsData);
        }

        const stateClientId = location.state?.targetClientId;

        if (planId) {
          const planRes = await fetch(`http://localhost:3000/workouts/plans/${planId}`, { headers });
          if (planRes.ok) {
            const planData = await planRes.json();
            setTemplateName(planData.title || "");
            setDescription(planData.description || "");

            // Detect if this plan belongs to a different trainer
            const isOwnPlan = !planData.createdById || planData.createdById === user?.id;
            if (!isOwnPlan) {
              // It's a shared template — do NOT pre-select client, do NOT allow patching the original
              setIsTemplatePlan(true);
              setTemplateOwnerName(planData.createdBy?.fullName || "Another Trainer");
              setSelectedClient(""); // Force user to pick their own client
            } else {
              setIsTemplatePlan(false);
              setSelectedClient(planData.clientId || "");
            }

            if (isOwnPlan && planData.scheduledDate) {
              const d = new Date(planData.scheduledDate);
              const pad = (n: number) => String(n).padStart(2, '0');
              setScheduledDateTime(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
            }
            
            const mappedExercises = planData.exercises.map((pEx: any) => {
              return {
                id: pEx.id,
                exerciseId: pEx.exerciseId,
                name: pEx.exercise?.name || "Exercise Module",
                notes: pEx.notes || "",
                sets: pEx.sets.map((s: any) => ({
                  id: s.id,
                  type: 'Working',
                  weight: String(s.expectedWeight),
                  reps: String(s.expectedReps),
                  rest: String(pEx.restTimeSec || 60)
                }))
              };
            });
            setWorkoutExercises(mappedExercises);
          }
        } else {
          if (stateClientId) {
            setSelectedClient(stateClientId);
          } else if (clientsData.length > 0) {
            setSelectedClient(clientsData[0].id);
          }
        }
      } catch (err) {
        console.error('Failed to load builder resources:', err);
      }
    };

    if (user) {
      fetchResources();
    }
  }, [user, planId, location.state]);

  const filteredLibrary = useMemo(() => {
    return exercises.filter(ex => {
      const matchesCategory = selectedCategory === "All" || 
        ex.muscles?.some(m => m.muscle?.category?.toLowerCase() === selectedCategory.toLowerCase());
      
      const matchesSearch = ex.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ex.description?.toLowerCase().includes(searchQuery.toLowerCase());
        
      return matchesCategory && matchesSearch;
    });
  }, [exercises, selectedCategory, searchQuery]);

  const addExerciseToWorkout = (ex: Exercise) => {
    const newEx: WorkoutExercise = {
      id: `we-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      exerciseId: ex.id,
      name: ex.name,
      sets: [{ id: `s-${Date.now()}`, type: 'Working', weight: defaultSetWeight, reps: '10', rest: '60' }],
      notes: ''
    };
    setWorkoutExercises([...workoutExercises, newEx]);
  };

  const copyExercise = (workoutEx: WorkoutExercise) => {
    const copiedEx: WorkoutExercise = {
      ...workoutEx,
      id: `we-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      sets: workoutEx.sets.map(s => ({ ...s, id: `s-${Date.now()}-${Math.random().toString(36).substr(2, 5)}` }))
    };
    setWorkoutExercises([...workoutExercises, copiedEx]);
  };

  const removeExercise = (id: string) => {
    setModalConfig({
      isOpen: true,
      title: 'Remove Exercise Block?',
      message: 'This exercise block and all its set parameters will be deleted from the current workout.',
      type: 'danger',
      onConfirm: () => {
        setWorkoutExercises(prev => prev.filter(ex => ex.id !== id));
        closeModal();
      }
    });
  };

  const addSet = (workoutExId: string) => {
    setWorkoutExercises(workoutExercises.map(ex => {
      if (ex.id === workoutExId) {
        return {
          ...ex,
          sets: [...ex.sets, { id: `s-${Date.now()}`, type: 'Working', weight: defaultSetWeight, reps: '10', rest: '60' }]
        };
      }
      return ex;
    }));
  };

  const removeSet = (workoutExId: string, setId: string) => {
    setWorkoutExercises(workoutExercises.map(ex => {
      if (ex.id === workoutExId) {
        return { ...ex, sets: ex.sets.filter(s => s.id !== setId) };
      }
      return ex;
    }));
  };

  const updateSetField = (workoutExId: string, setId: string, field: 'weight' | 'reps' | 'rest', value: string) => {
    setWorkoutExercises(workoutExercises.map(ex => {
      if (ex.id === workoutExId) {
        return {
          ...ex,
          sets: ex.sets.map(s => s.id === setId ? { ...s, [field]: value } : s)
        };
      }
      return ex;
    }));
  };

  const updateExerciseNotes = (workoutExId: string, value: string) => {
    setWorkoutExercises(workoutExercises.map(ex => {
      if (ex.id === workoutExId) {
        return { ...ex, notes: value };
      }
      return ex;
    }));
  };

  const handleSaveTemplate = async () => {
    if (!selectedClient) {
      setModalConfig({
        isOpen: true,
        title: 'Validation Failure',
        message: 'A target client profile must be selected to save and schedule a workout plan.',
        type: 'warning',
        onConfirm: closeModal
      });
      return;
    }

    if (workoutExercises.length === 0) {
      setModalConfig({
        isOpen: true,
        title: 'Empty Workout',
        message: 'Please append at least one exercise block to the workout canvas.',
        type: 'warning',
        onConfirm: closeModal
      });
      return;
    }

    setIsSaving(true);
    const token = localStorage.getItem('fitsync_token');
    
    // Construct payload strictly mapping CreateWorkoutPlanSchema
    const payload = {
      clientId: selectedClient,
      title: templateName,
      description: description,
      scheduledDate: new Date(scheduledDateTime).toISOString(),
      isRecurring: false,
      exercises: workoutExercises.map((we, idx) => ({
        exerciseId: we.exerciseId,
        orderIndex: idx,
        restTimeSec: parseInt(we.sets[0]?.rest) || 60,
        notes: we.notes,
        sets: we.sets.map((s, sIdx) => ({
          setIndex: sIdx,
          expectedReps: parseInt(s.reps) || 10,
          expectedWeight: parseFloat(s.weight) || 0
        }))
      }))
    };

    try {
      // If it's a foreign plan (template mode), always create a new plan (POST)
      // If it's our own plan and we have a planId, update it (PATCH)
      const isEditing = planId && !isTemplatePlan;
      const url = isEditing
        ? `http://localhost:3000/workouts/plans/${planId}`
        : `http://localhost:3000/workouts/plans?trainerId=${user?.id}`;
      const method = isEditing ? 'PATCH' : 'POST';

      const response = await fetch(url, {
        method: method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error('Failed to save workout plan entry');
      }

      setModalConfig({
        isOpen: true,
        title: isEditing ? 'Workout Updated' : 'Workout Published',
        message: isEditing
          ? 'The training workout has been successfully updated.'
          : isTemplatePlan
            ? 'A new workout plan has been created from this template and scheduled for your client.'
            : 'The training workout has been successfully published and scheduled.',
        type: 'success',
        onConfirm: () => {
          closeModal();
          navigate('/workouts');
        }
      });
    } catch (err: any) {
      console.error(err);
      setModalConfig({
        isOpen: true,
        title: 'Publish Failed',
        message: err.message || 'An error occurred during workout publishing.',
        type: 'danger',
        onConfirm: closeModal
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="w-full flex flex-col lg:flex-row lg:h-[calc(100vh-140px)] rounded-[var(--radius-xl)] border border-secondary-container/10 bg-background shadow-2xl relative overflow-x-hidden">
      {/* Left Sidebar: Exercise Library */}
      <aside className="w-full lg:w-60 max-h-[40vh] lg:max-h-none lg:h-full bg-surface-container-low/40 border-b lg:border-b-0 lg:border-r border-secondary-container/10 flex flex-col shrink-0 overflow-hidden z-20 backdrop-blur-xl">
        <div className="p-4 border-b border-secondary-container/10 bg-surface-container-high/20">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-black text-on-surface uppercase tracking-tight leading-none">Library</h2>
            <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center border border-primary/20 shadow-lg">
               <span className="material-symbols-outlined text-primary text-[16px]">database</span>
            </div>
          </div>
          <div className="relative mb-3">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant/40 text-[14px]">hub</span>
            <input
              type="text"
              className="w-full bg-surface-container-low/60 border border-secondary-container/20 rounded-lg py-2 pl-9 pr-3 text-[10px] font-bold text-on-surface focus:border-primary/40 focus:ring-4 focus:ring-primary/5 outline-none transition-all placeholder:text-on-surface-variant/20 shadow-inner uppercase tracking-tight"
              placeholder="Search library..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`text-[8px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg border transition-all whitespace-nowrap shadow-sm cursor-pointer ${
                  selectedCategory === cat 
                    ? 'bg-primary text-on-primary border-primary shadow-lg' 
                    : 'bg-surface-container-high/40 text-on-surface-variant/40 border-secondary-container/10 hover:text-on-surface transition-all'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-2 no-scrollbar">
          {filteredLibrary.map(ex => (
            <div
              key={ex.id}
              onClick={() => addExerciseToWorkout(ex)}
              className="bg-surface-container-high/20 border border-secondary-container/10 p-2.5 rounded-xl flex items-center gap-3 cursor-pointer hover:border-primary/40 hover:bg-surface-container-high/40 transition-all group shadow-sm"
            >
              <div className="h-9 w-9 rounded-lg bg-surface-container-high/60 flex items-center justify-center border border-secondary-container/10 group-hover:border-primary/20 transition-all shadow-md overflow-hidden">
                <span className="material-symbols-outlined text-primary/20 group-hover:text-primary transition-all text-[18px]">fitness_center</span>
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-[10px] font-black text-on-surface uppercase tracking-tight truncate leading-none mb-1">{ex.name}</h3>
                <span className="text-[7px] font-black text-on-surface-variant/40 uppercase tracking-widest leading-none block">Exercise</span>
              </div>
              <div className="w-5 h-5 rounded-lg bg-primary/5 border border-primary/10 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all shadow-inner">
                <span className="material-symbols-outlined text-primary text-[12px] font-black">add</span>
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* Center: Workout Canvas */}
      <section className="flex-1 min-h-[60vh] lg:h-full bg-surface-container-low/40 overflow-y-auto p-6 no-scrollbar relative z-10">
        <div className="max-w-[800px] mx-auto space-y-8 pb-10">
          {/* Template Mode Banner */}
          {isTemplatePlan && (
            <div className="flex items-center gap-4 px-5 py-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 shadow-md mb-2 animate-in fade-in slide-in-from-top-2">
              <span className="material-symbols-outlined text-amber-400 text-[22px]">content_copy</span>
              <div className="flex-1 min-w-0">
                <span className="text-[9px] font-black uppercase tracking-widest text-amber-400 block">Shared Template Mode</span>
                <span className="text-[10px] font-bold text-on-surface/70">
                  Viewing a plan shared by <strong>{templateOwnerName}</strong>. Select your own client and save to create a new plan from this template.
                </span>
              </div>
            </div>
          )}
          {/* Canvas Header */}
          <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-6 border-b border-secondary-container/10 pb-6 relative">
            <div className="flex-1 relative z-10 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-primary/10 rounded-xl flex items-center justify-center border border-primary/20 shadow-xl">
                   <span className="material-symbols-outlined text-primary text-[18px] fill">design_services</span>
                </div>
                 <div className="flex items-center gap-2 flex-wrap">
                    <span className="bg-primary/20 text-primary text-[7px] px-2 py-0.5 rounded-full font-black uppercase tracking-[0.2em] border border-primary/30">Workout</span>
                    <select 
                       value={selectedClient} 
                       onChange={e => setSelectedClient(e.target.value)} 
                       className="bg-surface-container-high border border-secondary-container/15 rounded-lg px-3 py-1 text-[8px] font-black text-primary uppercase tracking-widest outline-none cursor-pointer shadow-sm"
                    >
                      <option value="">Select Athlete Target…</option>
                      {clients.map(c => <option key={c.id} value={c.id}>{c.fullName}</option>)}
                    </select>
                    <div className="flex items-center gap-1.5 ml-2">
                      <span className="text-[7px] font-black text-on-surface-variant/40 uppercase tracking-widest">Schedule:</span>
                      <input
                        type="datetime-local"
                        value={scheduledDateTime}
                        onChange={e => setScheduledDateTime(e.target.value)}
                        className="bg-surface-container-high border border-secondary-container/15 rounded-lg px-3 py-1 text-[8px] font-black text-primary uppercase tracking-widest outline-none cursor-pointer shadow-sm text-center focus:border-primary transition-all"
                      />
                    </div>
                 </div>
              </div>
              <input
                className="w-full bg-transparent border-none focus:ring-0 text-2xl font-black text-on-surface py-1 outline-none uppercase tracking-tighter placeholder:opacity-10 h-auto leading-none mb-1"
                type="text"
                value={templateName}
                placeholder="UNTITLED"
                onChange={(e) => setTemplateName(e.target.value)}
              />
              <div className="flex items-start gap-4 text-on-surface-variant/40 group/desc">
                 <textarea
                  className="w-full bg-transparent border-none focus:ring-0 text-[10px] font-medium resize-none h-auto py-1 italic outline-none leading-relaxed placeholder:text-on-surface-variant/10 transition-all"
                  placeholder="Append objectives..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-row xl:flex-col gap-2 shrink-0 relative z-10">
              <button 
                onClick={handleSaveTemplate}
                disabled={isSaving}
                className="px-5 py-2.5 bg-primary text-on-primary text-[8px] font-black uppercase tracking-[0.2em] rounded-xl hover:brightness-110 disabled:opacity-50 transition-all shadow-xl shadow-primary/30 active:scale-95 group flex items-center gap-2 cursor-pointer"
              >
                <span className={`material-symbols-outlined text-[16px] ${isSaving ? 'animate-spin' : 'group-hover:-translate-y-0.5'} transition-transform`}>
                  {isSaving ? 'sync' : 'rocket_launch'}
                </span>
                {isSaving ? 'Publishing...' : isTemplatePlan ? 'Use Template' : planId ? 'Update Workout' : 'Publish Workout'}
              </button>
            </div>
          </div>

          {/* Canvas Area */}
          <div className="space-y-6">
            {workoutExercises.map((workoutEx, idx) => (
              <div key={workoutEx.id} className="glass-card !p-0 overflow-hidden shadow-xl hover-card-motion group relative">
                {/* Block Header */}
                <div className="bg-surface-container-high/40 px-5 py-3 flex items-center justify-between border-b border-secondary-container/10 relative z-10">
                  <div className="flex items-center gap-4">
                    <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-black text-[10px] border border-primary/20 shadow-xl group-hover:bg-primary group-hover:text-on-primary transition-all duration-300">
                      {idx + 1}
                    </div>
                    <div className="h-5 w-px bg-secondary-container/20"></div>
                    <div>
                       <span className="text-[7px] font-black text-primary uppercase tracking-[0.2em] mb-0.5 block leading-none">Module</span>
                       <h3 className="text-xs font-black text-on-surface uppercase tracking-tight leading-none group-hover:text-primary transition-colors">
                        {workoutEx.name}
                       </h3>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button 
                      onClick={() => copyExercise(workoutEx)}
                      className="w-7 h-7 bg-surface-container-high/60 rounded-lg text-on-surface-variant/40 hover:text-primary transition-all flex items-center justify-center shadow-lg hover:-translate-y-0.5 border border-secondary-container/5 cursor-pointer"
                      title="Clone"
                    >
                      <span className="material-symbols-outlined text-[16px]">content_copy</span>
                    </button>
                    <button 
                      onClick={() => removeExercise(workoutEx.id)}
                      className="w-7 h-7 bg-surface-container-high/60 rounded-lg text-on-surface-variant/40 hover:text-error transition-all flex items-center justify-center shadow-lg hover:-translate-y-0.5 border border-secondary-container/5 cursor-pointer"
                      title="Remove"
                    >
                      <span className="material-symbols-outlined text-[16px]">delete_forever</span>
                    </button>
                  </div>
                </div>
                {/* Block Body */}
                <div className="p-5 space-y-3 relative z-10">
                  <div className="grid grid-cols-[32px_1fr_70px_70px_70px_28px] gap-3 text-[7px] font-black uppercase tracking-[0.2em] text-on-surface-variant/40 px-3">
                    <div className="text-center">Idx</div>
                    <div>Intensity</div>
                    <div className="text-center">Load ({clientWeightUnit})</div>
                    <div className="text-center">Volume (Reps)</div>
                    <div className="text-center">Recovery (Sec)</div>
                    <div></div>
                  </div>
                  
                  <div className="space-y-1.5">
                    {workoutEx.sets.map((set, sIdx) => (
                      <div key={set.id} className="grid grid-cols-[32px_1fr_70px_70px_70px_28px] gap-3 items-center bg-surface-container-high/20 px-3 py-1.5 rounded-xl border border-secondary-container/5 hover:border-primary/20 hover:bg-primary/[0.02] transition-all group/set shadow-sm">
                        <div className="text-center text-[10px] font-black text-on-surface-variant/10">#{sIdx + 1}</div>
                        <div className="relative">
                           <select 
                              value={set.type}
                              onChange={(e) => updateSetField(workoutEx.id, set.id, 'type' as any, e.target.value)}
                              className="w-full bg-surface-container-low/40 border border-secondary-container/10 rounded-lg px-2 py-1.5 text-[9px] font-black uppercase tracking-tight text-on-surface focus:border-primary/40 focus:ring-4 focus:ring-primary/5 outline-none cursor-pointer appearance-none shadow-sm"
                           >
                              <option value="Working">Working</option>
                              <option value="Warmup">Warmup</option>
                              <option value="Failure">Failure</option>
                           </select>
                        </div>
                        <input 
                           className="bg-surface-container-low/40 border border-secondary-container/10 rounded-lg px-2 py-1.5 text-[9px] font-black text-on-surface focus:border-primary/40 outline-none text-center shadow-sm" 
                           placeholder={clientWeightUnit} 
                           value={set.weight} 
                           onChange={(e) => updateSetField(workoutEx.id, set.id, 'weight', e.target.value)}
                        />
                        <input 
                           className="bg-surface-container-low/40 border border-secondary-container/10 rounded-lg px-2 py-1.5 text-[9px] font-black text-on-surface focus:border-primary/40 outline-none text-center shadow-sm" 
                           placeholder="REPS" 
                           value={set.reps} 
                           onChange={(e) => updateSetField(workoutEx.id, set.id, 'reps', e.target.value)}
                        />
                        <input 
                           className="bg-surface-container-low/40 border border-secondary-container/10 rounded-lg px-2 py-1.5 text-[9px] font-black text-on-surface focus:border-primary/40 outline-none text-center shadow-sm" 
                           placeholder="REST" 
                           value={set.rest} 
                           onChange={(e) => updateSetField(workoutEx.id, set.id, 'rest', e.target.value)}
                        />
                        <button 
                          onClick={() => removeSet(workoutEx.id, set.id)}
                          className="w-6 h-6 rounded-lg text-on-surface-variant/10 hover:text-error hover:bg-error/10 transition-all flex items-center justify-center opacity-0 group-hover/set:opacity-100 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[14px]">close</span>
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-2.5 items-center">
                    <button 
                      onClick={() => addSet(workoutEx.id)}
                      className="flex items-center gap-2 px-3 py-1.5 bg-primary/5 text-primary text-[7px] font-black uppercase tracking-[0.2em] rounded-lg hover:bg-primary hover:text-on-primary transition-all border border-primary/10 shadow-lg active:scale-95 group cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[14px] group-hover:rotate-90 transition-transform duration-500">add_circle</span>
                      Append Set
                    </button>
                    <div className="flex-1 bg-surface-container-high/20 rounded-lg border border-secondary-container/5 p-0.5 flex items-center px-3 shadow-inner">
                       <span className="material-symbols-outlined text-primary/20 mr-2 text-[14px]">terminal</span>
                       <input
                        className="flex-1 bg-transparent border-none text-[9px] font-bold text-on-surface italic placeholder:text-on-surface-variant/10 focus:ring-0 py-1 outline-none"
                        placeholder="Tactical cues..."
                        type="text"
                        value={workoutEx.notes}
                        onChange={(e) => updateExerciseNotes(workoutEx.id, e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
            
            {workoutExercises.length === 0 && (
              <div className="h-80 border-2 border-dashed border-secondary-container/10 rounded-[40px] flex flex-col items-center justify-center text-on-surface-variant gap-6 bg-surface-container-low/10 relative overflow-hidden group">
                <div className="w-24 h-24 rounded-[32px] bg-surface-container-high/40 flex items-center justify-center shadow-xl relative z-10 border border-secondary-container/10 group-hover:scale-105 transition-transform duration-500">
                  <span className="material-symbols-outlined text-[48px] text-primary/10 group-hover:text-primary/20 transition-colors">architecture</span>
                </div>
                <div className="text-center relative z-10">
                   <h4 className="text-xl font-black uppercase tracking-[0.3em] mb-2 text-on-surface opacity-10">Standby</h4>
                   <p className="text-xs font-medium italic text-on-surface-variant/40">Select movement modules to initialize workout.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Global Notification System */}
      <NotificationModal
        isOpen={modalConfig.isOpen}
        title={modalConfig.title}
        message={modalConfig.message}
        type={modalConfig.type}
        onConfirm={modalConfig.onConfirm}
        onCancel={closeModal}
        confirmLabel="Acknowledge"
        cancelLabel="Abort"
      />
    </div>
  );
};

export default WorkoutBuilder;
