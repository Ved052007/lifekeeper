'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Route } from 'next';
import {
  ShieldCheck,
  FolderOpen,
  Sparkles,
  BellRing,
  LayoutDashboard,
  Check,
  ArrowRight,
  ArrowLeft,
  UploadCloud,
  FileText,
  Lock,
  CreditCard,
  Laptop,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

interface StepContent {
  step: number;
  title: string;
  subtitle: string;
  icon: React.ElementType;
}

const STEPS: StepContent[] = [
  {
    step: 1,
    title: 'Welcome to Lifekeeper',
    subtitle: 'Your personal life, organized and understood',
    icon: Sparkles,
  },
  {
    step: 2,
    title: 'The Document Vault',
    subtitle: 'Private storage for insurance, titles, deeds & vital records',
    icon: FolderOpen,
  },
  {
    step: 3,
    title: 'Deposit Your First Document',
    subtitle: 'Add a policy, receipt, bill, or warranty to start your vault',
    icon: UploadCloud,
  },
  {
    step: 4,
    title: 'Intelligent AI Extraction',
    subtitle: 'Automated entity parsing with required user approval',
    icon: Sparkles,
  },
  {
    step: 5,
    title: 'Timeline & Deadlines',
    subtitle: 'Proactive reminders for renewals, expirations, and payments',
    icon: BellRing,
  },
  {
    step: 6,
    title: 'Your Vault is Ready',
    subtitle: 'Take control of your personal records',
    icon: LayoutDashboard,
  },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const completeOnboarding = () => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('lifekeeper_onboarding_completed', 'true');
    }
    router.push('/dashboard' as Route);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || isUploading) return;
    // Keep the File in state, but let choosing the same file trigger a retry.
    e.currentTarget.value = '';

    setUploadedFile(file);
    setIsUploading(true);
    setUploadSuccess(false);
    setUploadError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/v1/documents/upload', {
        method: 'POST',
        body: formData,
        signal: AbortSignal.timeout(90_000),
      });

      const result = await res.json().catch(() => null);
      if (!res.ok) {
        setUploadError(typeof result?.error === 'string' ? result.error :
          `Upload failed (${res.status}). You can continue setup and upload from the Vault later.`);
      } else if (typeof result?.id !== 'string' || !result.id.trim()) {
        setUploadError('Upload could not be confirmed. Check your Vault before retrying.');
      } else {
        setUploadSuccess(true);
      }
    } catch {
      setUploadError('Upload interrupted. Check your Vault before retrying or continue setup.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="archive-app min-h-dvh bg-background flex flex-col justify-between p-4 sm:p-6 lg:p-8 font-sans">
      {/* Header with Logo and Skip */}
      <header className="max-w-4xl w-full mx-auto flex items-center justify-between pb-6 border-b border-border">
        <div className="flex items-center gap-2.5">
          <div className="size-8 rounded-lg bg-forest text-forest-foreground flex items-center justify-center font-serif font-normal text-base shadow-subtle">
            L
          </div>
          <span className="font-serif text-lg font-normal text-foreground tracking-tight">
            Lifekeeper
          </span>
        </div>

        <button
          disabled={isUploading}
          onClick={completeOnboarding}
          className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer min-h-11 px-3 rounded-md hover:bg-muted"
        >
          Skip setup
        </button>
      </header>

      {/* Main Container */}
      <main className="max-w-2xl w-full mx-auto my-auto py-8">
        {/* Progress Bar & Indicators */}
        <div className="mb-8">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
            <span>Step {currentStep} of {STEPS.length}</span>
            <span>{STEPS[currentStep - 1].title}</span>
          </div>
          <progress aria-label="Setup progress" value={currentStep} max={STEPS.length} className="archive-progress block h-1.5 w-full" />
        </div>

        {/* Step Cards */}
        <Card className="border-border border-t-2 border-t-primary bg-card shadow-none rounded-lg">
          <CardContent className="p-6 sm:p-8 space-y-6">
            {/* Step 1: Welcome to Lifekeeper */}
            {currentStep === 1 && (
              <div className="space-y-6 text-center py-4">
                <div className="size-16 rounded-2xl bg-forest/10 border border-forest/20 text-forest mx-auto flex items-center justify-center">
                  <Sparkles className="size-8" />
                </div>
                <div className="space-y-2">
                  <h1 className="font-serif text-2xl sm:text-3xl font-normal text-foreground">
                    Welcome to Lifekeeper
                  </h1>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
                    Your life, organized and understood. Lifekeeper is your private life
                    management system designed to keep policies, warranties, recurring bills, and
                    important dates in one secure place.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-left">
                  <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1">
                    <ShieldCheck className="size-5 text-forest" />
                    <div className="text-xs font-semibold text-foreground">Workspace access</div>
                    <div className="text-[11px] text-muted-foreground">Your workspace controls access to your records.</div>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1">
                    <CreditCard className="size-5 text-forest" />
                    <div className="text-xs font-semibold text-foreground">Unified Records</div>
                    <div className="text-[11px] text-muted-foreground">Subscriptions, bills, and warranties organized.</div>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1">
                    <Sparkles className="size-5 text-forest" />
                    <div className="text-xs font-semibold text-foreground">Life Assistant</div>
                    <div className="text-[11px] text-muted-foreground">Grounded AI answers questions across your vault.</div>
                  </div>
                </div>
              </div>
            )}

            {/* Step 2: The Document Vault */}
            {currentStep === 2 && (
              <div className="space-y-6 text-center py-4">
                <div className="size-16 rounded-2xl bg-sage/60 border border-forest/20 text-forest mx-auto flex items-center justify-center">
                  <FolderOpen className="size-8" />
                </div>
                <div className="space-y-2">
                  <h1 className="font-serif text-2xl sm:text-3xl font-normal text-foreground">
                    The Document Vault
                  </h1>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
                    Deposit insurance policies, vehicle titles, property deeds, health records, and
                    purchase receipts. Find them by category in your private vault.
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-2 text-left text-xs text-muted-foreground">
                  <div className="flex items-center gap-2 text-foreground font-medium">
                    <Lock className="size-4 text-forest" />
                    <span>Private vault access</span>
                  </div>
                  <div>
                    View your uploads in your private vault and review the extracted details after processing.
                  </div>
                </div>
              </div>
            )}

            {/* Step 3: Deposit Your First Document */}
            {currentStep === 3 && (
              <div className="space-y-6 text-center py-4">
                <div className="size-16 rounded-2xl bg-forest/10 border border-forest/20 text-forest mx-auto flex items-center justify-center">
                  <UploadCloud className="size-8" />
                </div>
                <div className="space-y-2">
                  <h1 className="font-serif text-2xl sm:text-3xl font-normal text-foreground">
                    Deposit Your First Document
                  </h1>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
                    Upload an insurance declaration, an appliance receipt, or an electricity bill to
                    see automated processing in action.
                  </p>
                </div>

                <div className="border-2 border-dashed border-border hover:border-forest/50 rounded-2xl p-6 transition-colors bg-muted/10">
                  <label className="flex flex-col items-center justify-center cursor-pointer space-y-2">
                    <FileText className="size-8 text-forest" />
                    <span className="text-xs font-semibold text-foreground">
                      {uploadedFile ? uploadedFile.name : 'Click to choose a PDF or image'}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      PDF, PNG, JPG, or DOCX (up to 50MB)
                    </span>
                    <input
                      type="file"
                      disabled={isUploading}
                      onChange={handleFileUpload}
                      className="hidden"
                      accept=".pdf,.png,.jpg,.jpeg,.docx"
                    />
                  </label>
                  {isUploading && (
                    <div className="mt-3 text-xs text-forest animate-pulse">
                      Uploading to vault…
                    </div>
                  )}
                  {uploadSuccess && (
                    <div role="status" className="mt-3 flex items-center justify-center gap-1.5 text-xs text-forest font-medium">
                      <Check className="size-4" />
                      <span>Document securely deposited!</span>
                    </div>
                  )}
                  {uploadError && (
                    <div role="alert" className="mt-3 text-xs text-destructive font-medium">
                      {uploadError}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Step 4: AI Extraction */}
            {currentStep === 4 && (
              <div className="space-y-6 text-center py-4">
                <div className="size-16 rounded-2xl bg-forest/10 border border-forest/20 text-forest mx-auto flex items-center justify-center">
                  <Sparkles className="size-8" />
                </div>
                <div className="space-y-2">
                  <h1 className="font-serif text-2xl sm:text-3xl font-normal text-foreground">
                    Intelligent Extraction & User Approval
                  </h1>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
                    Lifekeeper scans document text and identifies key dates, net amounts, providers, and
                    renewal cycles with dynamic confidence scoring.
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-forest/20 bg-sage/20 space-y-2 text-left">
                  <div className="flex items-center gap-2 text-forest font-semibold text-xs">
                    <ShieldCheck className="size-4" />
                    <span>You Stay in Control</span>
                  </div>
                  <div className="text-xs text-muted-foreground leading-relaxed">
                    AI never creates records automatically without your explicit review. Once you approve
                    extracted fields, Lifekeeper converts them into structured warranties, subscriptions,
                    assets, or bills.
                  </div>
                </div>
              </div>
            )}

            {/* Step 5: Reminders & Timeline */}
            {currentStep === 5 && (
              <div className="space-y-6 text-center py-4">
                <div className="size-16 rounded-2xl bg-forest/10 border border-forest/20 text-forest mx-auto flex items-center justify-center">
                  <BellRing className="size-8" />
                </div>
                <div className="space-y-2">
                  <h1 className="font-serif text-2xl sm:text-3xl font-normal text-foreground">
                    Reminders & Deadlines
                  </h1>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
                    Never lose coverage or pay a late fee. Lifekeeper suggests reminders for upcoming
                    policy renewals, warranty expirations, and utility due dates.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                  <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1">
                    <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <Laptop className="size-4 text-forest" />
                      Warranty Coverage
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Lead-time alerts 30 days before manufacturer warranties expire.
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1">
                    <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <CreditCard className="size-4 text-forest" />
                      Subscription Renewals
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Spot annual charges before they hit your card.
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Step 6: Vault Ready */}
            {currentStep === 6 && (
              <div className="space-y-6 text-center py-4">
                <div className="size-16 rounded-2xl bg-primary text-primary-foreground mx-auto flex items-center justify-center shadow-subtle">
                  <Check className="size-8" />
                </div>
                <div className="space-y-2">
                  <h1 className="font-serif text-2xl sm:text-3xl font-normal text-foreground">
                    Your Vault is Ready
                  </h1>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
                    You are now ready to explore your Lifekeeper dashboard, deposit documents, and ask
                    the AI Life Assistant questions anytime.
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-border bg-muted/20 text-xs text-muted-foreground text-left space-y-1.5">
                  <div className="font-medium text-foreground">Pro Tips:</div>
                  <div>• Press <kbd className="px-1.5 py-0.5 rounded bg-card border border-border text-[10px] font-mono">⌘K</kbd> or <kbd className="px-1.5 py-0.5 rounded bg-card border border-border text-[10px] font-mono">Ctrl+K</kbd> anywhere to open Global Search.</div>
                  <div>• Click <strong>AI Assistant</strong> in the sidebar to ask questions across your documents.</div>
                </div>
              </div>
            )}

            {/* Navigation Buttons */}
            <div className="pt-4 flex items-center justify-between border-t border-border">
              {currentStep > 1 ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isUploading}
                  onClick={() => setCurrentStep(prev => prev - 1)}
                  className="flex items-center gap-1.5 text-xs h-9 cursor-pointer"
                >
                  <ArrowLeft className="size-3.5" />
                  Back
                </Button>
              ) : (
                <div />
              )}

              {currentStep < 6 ? (
                <Button
                  variant="forest"
                  size="sm"
                  disabled={isUploading}
                  onClick={() => setCurrentStep(prev => prev + 1)}
                  className="flex items-center gap-1.5 text-xs h-9 cursor-pointer shadow-subtle"
                >
                  Continue
                  <ArrowRight className="size-3.5" />
                </Button>
              ) : (
                <Button
                  variant="forest"
                  size="sm"
                  onClick={completeOnboarding}
                  className="flex items-center gap-1.5 text-xs h-9 cursor-pointer shadow-subtle"
                >
                  Enter Dashboard
                  <ArrowRight className="size-3.5" />
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </main>

      {/* Footer */}
      <footer className="max-w-4xl w-full mx-auto text-center py-4 text-[11px] text-muted-foreground border-t border-border">
        Lifekeeper · Private vault for personal records
      </footer>
    </div>
  );
}
