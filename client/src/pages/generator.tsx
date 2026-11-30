import { useEffect, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import Header from "@/components/layout/header";
import Footer from "@/components/layout/footer";
import GeneratorFilters, { type GenerationFilters } from "@/components/generator/GeneratorFilters";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dice2, Crown, Bolt, Sun, Leaf, Flame, Save, Edit, Sparkles, Settings, RotateCcw, AlertCircle } from "lucide-react";
import { useCocktailStore } from "@/store/cocktail-store";
import { useLocation } from "wouter";
import { parseGeneratorPreset } from "@/lib/seo-preset";
import { trackSeoEvent } from "@/lib/seo-analytics";

// Import glass images for visualization
import shotImage from '@/assets/glass-images-new/shot.png';
import oldFashionedImage from '@/assets/glass-images-new/old-fashioned.png';
import highballImage from '@/assets/glass-images-new/highball.png';
import martiniImage from '@/assets/glass-images-new/martini.png';
import margaritaImage from '@/assets/glass-images-new/margarita.png';
import hurricaneImage from '@/assets/glass-images-new/hurricane.png';
import tumblerImage from '@/assets/glass-images-new/tumbler.png';
import snifterImage from '@/assets/glass-images-new/snifter.png';
import champagneFlute from '@/assets/glass-images-new/champagne-flute.png';
import beerMugImage from '@/assets/glass-images-new/beer-mug.png';
import redWineImage from '@/assets/glass-images-new/red-wine.png';
import whiteWineImage from '@/assets/glass-images-new/white-wine.png';
import sourImage from '@/assets/glass-images-new/sour.png';
import champagneSaucer from '@/assets/glass-images-new/champagne-saucer.png';

// Glass image mapping
const glassImageMap: Record<string, string> = {
  'shot': shotImage,
  'old-fashioned': oldFashionedImage,
  'highball': highballImage,
  'martini': martiniImage,
  'margarita': margaritaImage,
  'hurricane': hurricaneImage,
  'tumbler': tumblerImage,
  'snifter': snifterImage,
  'champagne-flute': champagneFlute,
  'beer-mug': beerMugImage,
  'red-wine': redWineImage,
  'white-wine': whiteWineImage,
  'sour': sourImage,
  'champagne-saucer': champagneSaucer,
};

// Function to translate categories to Russian
function translateCategory(category: string): string {
  const translations: Record<string, string> = {
    'classic': 'Классический',
    'crazy': 'Сумасшедший',
    'summer': 'Летний',
    'nonalcoholic': 'Безалкогольный',
    'shot': 'Шот'
  };
  return translations[category] || category;
}

/**
 * Рассчитывает стоимость ингредиента с учётом единицы измерения
 * Для жидкостей (unit: 'ml'): pricePerLiter в рублях за литр
 * Для фруктов/твёрдых (unit: 'kg'/'g'): pricePerLiter в копейках за кг
 * @param amount - количество в мл или граммах
 * @param pricePerLiter - цена за литр/кг
 * @param unit - единица измерения ингредиента из базы ('ml', 'kg', 'g', 'piece')
 */
function calculateIngredientCost(amount: number, pricePerLiter: number, unit: string): number {
  // Для штучных товаров - полная цена за штуку
  if (unit === 'piece') {
    return pricePerLiter;
  }
  
  // Базовый расчёт: (количество / 1000) * цена
  // Для жидкостей: amount в мл, pricePerLiter в ₽/л -> (мл/1000)*₽/л = рубли
  // Для фруктов: amount в г, pricePerLiter в коп/кг -> (г/1000)*коп/кг = копейки
  const baseCost = (amount / 1000) * pricePerLiter;
  
  // Для фруктов (kg/g) цена хранится в копейках - делим на 100 для получения рублей
  if (unit === 'kg' || unit === 'g') {
    return baseCost / 100;
  }
  
  return baseCost;
}

interface GeneratedRecipe {
  name: string;
  description: string;
  glass: {
    id?: number;
    name: string;
    capacity: number;
    shape: string;
    createdAt?: Date | null;
  };
  ingredients: {
    ingredient: {
      id: number;
      name: string;
      color: string;
      abv: number;
      pricePerLiter: number;
    };
    amount: number;
    unit: string;
    order: number;
  }[];
  totalVolume: number;
  category: string;
}

const GENERATION_MODES = [
  { 
    id: 'classic', 
    label: 'Классический', 
    icon: Crown, 
    color: 'bg-neon-purple',
    description: 'Проверенные временем рецепты'
  },
  { 
    id: 'crazy', 
    label: 'Сумасшедший', 
    icon: Bolt, 
    color: 'bg-neon-pink',
    description: 'Экспериментальные сочетания'
  },
  { 
    id: 'summer', 
    label: 'Летний', 
    icon: Sun, 
    color: 'bg-neon-amber',
    description: 'Освежающие напитки'
  },
  { 
    id: 'nonalcoholic', 
    label: 'Безалкогольный', 
    icon: Leaf, 
    color: 'bg-green-500',
    description: 'Для всех возрастов'
  },
  { 
    id: 'shot', 
    label: 'Шот', 
    icon: Flame, 
    color: 'bg-red-500',
    description: 'Крепкие и быстрые'
  }
];

export default function Generator() {
  const [initialPreset] = useState(() => parseGeneratorPreset(window.location.search));
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedMode, setSelectedMode] = useState<string>(initialPreset.mode || 'classic');
  const [generatedRecipe, setGeneratedRecipe] = useState<GeneratedRecipe | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showFilters, setShowFilters] = useState(!!initialPreset.ingredientIds?.length || !!initialPreset.tastePreferences);
  const { loadRecipe } = useCocktailStore();
  const [, setLocation] = useLocation();

  useEffect(() => { trackSeoEvent('generator_open', {page_type:'generator',source:initialPreset.source}); }, [initialPreset]);

  // Состояние фильтров
  const [filters, setFilters] = useState<GenerationFilters>({
    mode: initialPreset.mode || 'classic',
    requiredIngredients: initialPreset.ingredientIds || [],
    requiredCategories: [],
    maxAlcoholContent: initialPreset.mode === 'nonalcoholic' ? 0 : 50,
    minAlcoholContent: 0,
    maxPrice: 5000,
    preferredCategories: [],
    glassType: 'any',
    complexity: 'simple',
    tastePreferences: {
      sweet: initialPreset.tastePreferences?.sweet ?? 5,
      sour: initialPreset.tastePreferences?.sour ?? 5,
      bitter: initialPreset.tastePreferences?.bitter ?? 5,
      alcohol: initialPreset.tastePreferences?.alcohol ?? 5
    }
  });

  const generateRecipeMutation = useMutation({
    mutationFn: async (generationFilters: GenerationFilters) => {
      const response = await apiRequest("POST", "/api/recipes/generate", generationFilters);
      return response.json();
    },
    onSuccess: (data) => {
      setGeneratedRecipe(data);
      setIsGenerating(false);
      trackSeoEvent('generation_completed', {page_type:'generator',source:initialPreset.source});
      toast({
        title: "Рецепт создан!",
        description: `Попробуйте ${data.name}`,
      });
    },
    onError: (error: any) => {
      setIsGenerating(false);
      trackSeoEvent('generation_failed', {page_type:'generator',source:initialPreset.source});
      // Check if it's an authentication error
      // Error message format: "401: {"error":"Authentication required"}" or "401: {"error":"Not authenticated"}"
      const errorMessage = error?.message || '';
      const isAuthError = errorMessage.includes('401') || 
                          errorMessage.includes('Not authenticated') ||
                          errorMessage.includes('Authentication required') ||
                          errorMessage.includes('Unauthorized') ||
                          error?.status === 401;
      
      if (isAuthError) {
        toast({
          title: (
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              Требуется авторизация
            </div>
          ),
          description: "Чтобы генерировать коктейли нужно зарегистрироваться/войти в аккаунт",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Ошибка генерации",
          description: "Не удалось создать рецепт. Попробуйте еще раз.",
          variant: "destructive",
        });
      }
    },
  });

  const saveRecipeMutation = useMutation({
    mutationFn: async (recipeData: any) => {
      return await apiRequest("POST", "/api/recipes", recipeData);
    },
    onSuccess: () => {
      trackSeoEvent('recipe_saved', {page_type:'generator',source:initialPreset.source});
      toast({
        title: "Рецепт сохранен",
        description: "Созданный коктейль добавлен в ваш профиль",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/recipes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/recipes/user"] });
    },
    onError: (error: any) => {
      // Check if it's an authentication error
      // Error message format: "401: {"error":"Authentication required"}" or "401: {"error":"Not authenticated"}"
      const errorMessage = error?.message || '';
      const isAuthError = errorMessage.includes('401') || 
                          errorMessage.includes('Not authenticated') ||
                          errorMessage.includes('Authentication required') ||
                          errorMessage.includes('Unauthorized') ||
                          error?.status === 401;
      
      if (isAuthError) {
        toast({
          title: (
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              Требуется авторизация
            </div>
          ),
          description: "Чтобы сохранить рецепт нужно зарегистрироваться/войти в аккаунт",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Ошибка сохранения",
          description: "Не удалось сохранить рецепт. Попробуйте еще раз.",
          variant: "destructive",
        });
      }
    },
  });

  const handleGenerate = () => {
    trackSeoEvent('generation_started', {page_type:'generator',source:initialPreset.source});
    setIsGenerating(true);
    const generationFilters = {
      ...filters,
      mode: selectedMode
    };
    generateRecipeMutation.mutate(generationFilters);
  };

  const handleFiltersChange = (newFilters: GenerationFilters) => {
    setFilters(newFilters);
  };

  const handleResetFilters = () => {
    setFilters({
      mode: selectedMode,
      requiredIngredients: [],
      requiredCategories: [],
      maxAlcoholContent: 50,
      minAlcoholContent: 0,
      maxPrice: 5000,
      preferredCategories: [],
      glassType: 'any',
      complexity: 'simple',
      tastePreferences: {
        sweet: 5,
        sour: 5,
        bitter: 5,
        alcohol: 5
      }
    });
  };

  const handleModeChange = (mode: string) => {
    setSelectedMode(mode);
    setFilters(prev => ({ ...prev, mode }));
  };

  const handleSaveGenerated = () => {
    if (!generatedRecipe) return;

    // Calculate stats
    const totalVolume = generatedRecipe.ingredients.reduce((sum, item) => sum + item.amount, 0);
    const totalAlcohol = generatedRecipe.ingredients.reduce((sum, item) => {
      return sum + (item.amount * (item.ingredient.abv / 100));
    }, 0);
    const totalAbv = totalVolume > 0 ? (totalAlcohol / totalVolume) * 100 : 0;
    // Используем функцию calculateIngredientCost для правильного расчёта с учётом единицы измерения
    const totalCost = generatedRecipe.ingredients.reduce((sum, item) => {
      return sum + calculateIngredientCost(item.amount, item.ingredient.pricePerLiter, item.unit);
    }, 0);

    const recipeData = {
      name: generatedRecipe.name,
      description: generatedRecipe.description,
      glassTypeId: generatedRecipe.glass?.id || 1,
      totalVolume,
      totalAbv: totalAbv.toFixed(2),
      totalCost: totalCost.toFixed(2),
      tasteBalance: { sweet: 5, sour: 5, bitter: 5, alcohol: Math.min(10, totalAbv / 5) },
      category: generatedRecipe.category,
      difficulty: "easy",
      isPublic: true,
      ingredients: generatedRecipe.ingredients.map((item) => ({
        ingredientId: item.ingredient.id,
        amount: item.amount.toFixed(2),
        unit: item.unit,
        order: item.order
      }))
    };

    saveRecipeMutation.mutate(recipeData);
  };
  
  const handleEditRecipe = () => {
    if (!generatedRecipe) return;
    
    // Convert generated recipe glass to proper GlassType format
    const glassType = {
      id: generatedRecipe.glass?.id || 1,
      name: generatedRecipe.glass.name,
      shape: generatedRecipe.glass.shape,
      capacity: generatedRecipe.glass.capacity,
      createdAt: new Date()
    };
    
    // Convert ingredients to proper format
    const ingredients = generatedRecipe.ingredients.map(item => ({
      ingredient: {
        subtype: null,
        sourceUrl: null,
        sourceName: null,
        sourceIcon: null,
        imageUrl: null,
        volume: null,
        ...item.ingredient,
        createdAt: new Date(),
        // Сохраняем реальные данные ингредиента вместо принудительного 'alcohol'/'ml'
        category: (item as any).ingredient.category || 'alcohol',
        abv: item.ingredient.abv.toString(),
        pricePerLiter: item.ingredient.pricePerLiter.toString(),
        tasteProfile: (item as any).ingredient.tasteProfile || { sweet: 5, sour: 5, bitter: 5, alcohol: 5 },
        unit: (item as any).ingredient.unit || 'ml'
      },
      amount: item.amount,
      unit: item.unit
    }));
    
    // Load the recipe into the cocktail store with name and description
    loadRecipe(glassType, ingredients, generatedRecipe.name, generatedRecipe.description);
    
    // Navigate to constructor
    setLocation('/constructor');
  };

  return (
    <div className="min-h-screen bg-night-blue text-ice-white">
      <Header />
      
      <section className="pt-48 pb-16 bg-gradient-to-b from-graphite to-night-blue">
        <div className="container mx-auto px-4">
          <div className="text-center mb-24">
            <h1
              className="text-4xl md:text-5xl font-bold mb-4 text-center drop-shadow-lg"
              style={{
                  color: '#b794f4'
                }}>
              <Dice2 className="hidden sm:inline mr-3 h-10 w-10 text-neon-purple" />
              Генератор Рецептов
            </h1>
            <p className="text-xl text-cream max-w-2xl mx-auto">
              Подберите новый вариант коктейля по выбранному режиму и ингредиентам
            </p>
            <div className="max-w-3xl mx-auto mt-6">
              <div className="h-px bg-gradient-to-r from-transparent via-purple-400/50 to-transparent"></div>
            </div>
          </div>

          <div className="max-w-4xl mx-auto">
            {/* Generation Modes */}
            <Card className="glass-effect border-none mb-8" style={{ boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3), 0 2px 6px rgba(0, 0, 0, 0.2)' }}>
              <CardContent className="p-6">
                <h3 className="text-2xl font-semibold mb-4 bg-gradient-to-r from-neon-turquoise to-electric bg-clip-text text-transparent"
                    style={{ textShadow: '0 0 15px rgba(0, 247, 239, 0.7)' }}>
                  Режим генерации
                </h3>
                <div className="grid grid-cols-1 gap-4">
                  {GENERATION_MODES.map((mode) => {
                    const IconComponent = mode.icon;
                    return (
                      <Button
                        key={mode.id}
                        variant={selectedMode === mode.id ? "default" : "outline"}
                        className={`h-auto flex flex-col items-center space-y-2 p-4 w-full ${
                          selectedMode === mode.id 
                            ? `${mode.color} text-night-blue` 
                            : 'border-gray-600 hover:border-neon-turquoise'
                        }`}
                        onClick={() => handleModeChange(mode.id)}
                      >
                        <IconComponent className="h-6 w-6" />
                        <div className="text-center">
                          <p className="font-semibold">{mode.label}</p>
                          <p className="text-xs opacity-80">{mode.description}</p>
                        </div>
                      </Button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Action Buttons Container */}
            <div className="flex flex-col sm:flex-row gap-4 mb-8 justify-center items-stretch max-w-3xl mx-auto">
              <Button
                onClick={handleGenerate}
                disabled={isGenerating || generateRecipeMutation.isPending}
                className="bg-gradient-to-r from-neon-purple to-neon-pink text-night-blue w-full sm:flex-1 h-11 text-base transition-all duration-200"
              >
                <Sparkles className="mr-2 h-4 w-4" />
                {isGenerating ? "Создание..." : "Создать напиток"}
              </Button>
              
              <Button
                variant="outline"
                onClick={() => setShowFilters(!showFilters)}
                className="border-neon-turquoise text-neon-turquoise hover:bg-neon-turquoise hover:text-night-blue w-full sm:flex-1 h-11 text-base"
              >
                <Settings className="mr-2 h-4 w-4" />
                {showFilters ? 'Скрыть фильтры' : 'Настроить фильтры'}
              </Button>
            </div>

            {/* Filters Panel */}
            {showFilters && (
              <div className="mb-8" style={{ border: '1px solid rgba(156, 163, 175, 0.3)', borderRadius: '0.5rem', padding: '0.5rem' }}>
                <GeneratorFilters
                  filters={filters}
                  onFiltersChange={handleFiltersChange}
                  onReset={handleResetFilters}
                />
              </div>
            )}

            {/* Generated Recipe */}
            {generatedRecipe && (
              <Card className="glass-effect border-none" style={{ 
                border: '2px solid rgba(139, 69, 255, 0.6)', 
                borderRadius: '1rem',
                boxShadow: '0 0 20px rgba(139, 69, 255, 0.4), 0 0 40px rgba(139, 69, 255, 0.2)'
              }}>
                <CardContent className="p-8">
                  <div className="text-center mb-6">
                    <h3 className="text-3xl font-bold text-neon-amber mb-2">
                      {generatedRecipe.name}
                    </h3>
                    <p className="text-cream">Летний коктейль с освежающим вкусом тропических фруктов</p>
                    <div className="mt-4">
                      <Badge className="bg-neon-turquoise text-night-blue">
                        {translateCategory(generatedRecipe.category)}
                      </Badge>
                    </div>
                  </div>

                  <div className="flex flex-col gap-8">
                    {/* Recipe Visual */}
                    <div className="text-center">
                      <div className="flex justify-center items-center gap-18 mb-4">
                        {/* Glass Image */}
                        <div className="flex-shrink-0">
                          <div 
                            className="relative w-32 h-48"
                            style={{
                              filter: 'drop-shadow(0 0 10px rgba(255, 255, 255, 0.15)) drop-shadow(0 4px 8px rgba(0, 0, 0, 0.2))'
                            }}
                          >
                            <img
                              src={glassImageMap[generatedRecipe.glass?.shape] || glassImageMap['old-fashioned']}
                              alt={generatedRecipe.glass?.name || 'Glass'}
                              className="w-full h-full object-contain"
                            />
                          </div>
                        </div>
                        
                        {/* Pyramid Visualization */}
                        <div className="flex-shrink-0">
                          <div 
                            className="relative w-32 h-48 bg-gradient-to-b from-gray-700/20 to-gray-900/40 border-2 border-gray-500 overflow-hidden"
                            style={{ 
                              clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)',
                              borderRadius: '0 0 8px 8px',
                              boxShadow: '0 8px 25px rgba(0, 0, 0, 0.4), 0 4px 10px rgba(0, 0, 0, 0.3), inset 0 1px 2px rgba(255, 255, 255, 0.1)',
                              filter: 'drop-shadow(0 4px 8px rgba(0, 0, 0, 0.2))',
                            }}
                          >
                            {generatedRecipe.ingredients.map((item, index) => {
                              const totalVolume = generatedRecipe.ingredients.reduce((sum, i) => sum + i.amount, 0);
                              const layerHeight = (item.amount / totalVolume) * 192; // 192px max height for full pyramid
                              const bottom = generatedRecipe.ingredients.slice(0, index).reduce((sum, i) => {
                                return sum + (i.amount / totalVolume) * 192;
                              }, 0);
                              
                              return (
                                <div
                                  key={index}
                                  className="absolute left-0 right-0 liquid-layer opacity-90"
                                  style={{
                                    height: `${layerHeight}px`,
                                    bottom: `${bottom}px`,
                                    background: `linear-gradient(to top, ${item.ingredient.color}, ${item.ingredient.color}dd)`,
                                    transition: 'all 0.8s cubic-bezier(0.4, 0, 0.2, 1)'
                                  }}
                                />
                              );
                            })}
                            {/* Subtle inner highlight */}
                            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white to-transparent opacity-5 w-2"></div>
                          </div>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-3 gap-4 text-center">
                        <div>
                          <div className="text-lg font-bold" style={{ color: '#3b82f6' }}>
                            {generatedRecipe.totalVolume}ml
                          </div>
                          <div className="text-sm text-cream">Объем</div>
                        </div>
                        <div>
                          <div className="text-lg font-bold" style={{ color: '#eab308' }}>
                            {generatedRecipe.ingredients.reduce((sum, item) => {
                              const totalVolume = generatedRecipe.ingredients.reduce((s, i) => s + i.amount, 0);
                              const totalAlcohol = generatedRecipe.ingredients.reduce((s, i) => s + (i.amount * (i.ingredient.abv / 100)), 0);
                              return totalVolume > 0 ? (totalAlcohol / totalVolume) * 100 : 0;
                            }, 0).toFixed(1)}%
                          </div>
                          <div className="text-sm text-cream">Крепость</div>
                        </div>
                        <div>
                          <div className="text-lg font-bold" style={{ color: '#22c55e' }}>
                            {generatedRecipe.ingredients.reduce((sum, item) => {
                              return sum + calculateIngredientCost(item.amount, item.ingredient.pricePerLiter, item.unit);
                            }, 0).toFixed(0)}₽
                          </div>
                          <div className="text-sm text-cream">Стоимость</div>
                        </div>
                      </div>
                    </div>

                    {/* Recipe Details */}
                    <div>
                      <h4 className="text-xl font-semibold mb-4 text-center text-white">Ингредиенты:</h4>
                      <div className="space-y-3 mb-6">
                        {generatedRecipe.ingredients.map((item, index) => (
                          <div key={index} className="flex justify-between items-center">
                            <div className="flex items-center space-x-2">
                              <div 
                                className="w-3 h-3 rounded-full"
                                style={{ backgroundColor: item.ingredient.color }}
                              />
                              <span className="text-cream">{item.ingredient.name}</span>
                            </div>
                            <span className="text-neon-amber font-semibold">
                              {item.amount}{item.unit}
                            </span>
                          </div>
                        ))}
                      </div>
                      
                      <div className="flex flex-col sm:flex-row gap-3 items-stretch justify-between">
                        <Button
                          onClick={handleGenerate}
                          disabled={isGenerating}
                          className="glow-button bg-gradient-to-r from-neon-purple to-neon-pink text-white px-6 py-2 w-full sm:w-[32%] hover:opacity-90 h-12 flex items-center justify-center"
                        >
                          <RotateCcw className="h-4 w-4" />
                        </Button>
                        <Button
                          onClick={handleSaveGenerated}
                          disabled={saveRecipeMutation.isPending}
                          className="glow-button bg-neon-turquoise text-night-blue px-6 py-2 w-full sm:w-[32%] hover:bg-neon-turquoise/90 h-12 flex items-center justify-center"
                        >
                          <Save className="mr-2 h-4 w-4" />
                          {saveRecipeMutation.isPending ? "Сохранение..." : "Сохранить"}
                        </Button>
                        <Button
                          onClick={handleEditRecipe}
                          variant="outline"
                          className="neon-border bg-transparent text-neon-purple px-6 py-2 w-full sm:w-[32%] hover:bg-neon-purple hover:text-night-blue h-12 flex items-center justify-center"
                        >
                          <Edit className="mr-2 h-4 w-4" />
                          Редактировать
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </section>
      
      <Footer />
    </div>
  );
}
