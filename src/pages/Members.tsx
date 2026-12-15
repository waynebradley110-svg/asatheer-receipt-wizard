import { useTranslation } from "@/i18n/LanguageProvider";
import { translate as uiText } from "@/i18n/translate";
import { getGenericError } from "@/lib/errorUtils";
import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Users, TrendingUp, Dumbbell, Heart, Trophy, Activity, Calendar, User, DollarSign, UserCheck, UserX, Search, Filter, Edit, Trash2, Crown } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { DigitalMemberCard } from "@/components/DigitalMemberCard";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";
import { MemberCard } from "@/components/members/MemberCard";
import { MemberDetailsSheet } from "@/components/members/MemberDetailsSheet";
import { MemberFilters } from "@/components/members/MemberFilters";

interface PaymentEntry {
  payment_method: string;
  amount: string;
}

const Members = () => {
  const { t: uiText } = useTranslation();
  const [members, setMembers] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [isVip, setIsVip] = useState(false);
  const [formData, setFormData] = useState({
    full_name: "",
    gender: "",
    phone_number: "",
    date_of_birth: "",
    subscription_plan: "",
    zone: "",
    notes: "",
    coach_name: "",
    payment_date: format(new Date(), "yyyy-MM-dd"),
  });
  const [renewDialogOpen, setRenewDialogOpen] = useState(false);
  const [renewingMember, setRenewingMember] = useState<any>(null);
  const [renewalMode, setRenewalMode] = useState<'extend' | 'reset'>('extend');
  const [paymentEntries, setPaymentEntries] = useState<PaymentEntry[]>([
    { payment_method: "", amount: "" }
  ]);
  const [cardDialogOpen, setCardDialogOpen] = useState(false);
  const [newMemberData, setNewMemberData] = useState<any>(null);
  const [viewCardDialogOpen, setViewCardDialogOpen] = useState(false);
  const [viewingMember, setViewingMember] = useState<any>(null);
  const [filterZone, setFilterZone] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("newest");
  const [deletingMember, setDeletingMember] = useState<string | null>(null);
  const { isAdmin } = useAuth();
  const [detailsSheetOpen, setDetailsSheetOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<any>(null);
  const [addServiceDialogOpen, setAddServiceDialogOpen] = useState(false);
  const [addingServiceMember, setAddingServiceMember] = useState<any>(null);
  const [registrationType, setRegistrationType] = useState<'membership' | 'event'>('membership');
  const [eventFormData, setEventFormData] = useState({
    event_type: '',
    event_name: '',
    event_date: '',
    event_time: '',
    venue: '',
    max_capacity: '',
    age_group: '',
    participant_name: '',
    participant_phone: '',
    participant_email: '',
    amount: '',
    payment_method: '',
    notes: ''
  });

  useEffect(() => {
    fetchMembers();
  }, []);

  const fetchMembers = async () => {
    const { data, error } = await supabase
      .from("members")
      .select("*, member_services(*)")
      .order("created_at", { ascending: false });

    if (error) {
      toast.error(uiText("Error fetching members"));
    } else {
      setMembers(data || []);
    }
  };

  const generateMemberId = () => {
    return `AS${Math.floor(1000 + Math.random() * 9000)}`;
  };

  const generateBarcode = () => {
    return `ASA${Date.now()}`;
  };

  const calculateExpiryDate = (startDate: Date, plan: string) => {
    const expiry = new Date(startDate);
    switch (plan) {
      case "1_day":
        expiry.setDate(expiry.getDate() + 1);
        break;
      case "1_month":
        expiry.setMonth(expiry.getMonth() + 1);
        break;
      case "2_months":
        expiry.setMonth(expiry.getMonth() + 2);
        break;
      case "3_months":
        expiry.setMonth(expiry.getMonth() + 3);
        break;
      case "6_months":
        expiry.setMonth(expiry.getMonth() + 6);
        break;
      case "1_year":
        expiry.setFullYear(expiry.getFullYear() + 1);
        break;
    }
    return expiry;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Validate payments
      const validPayments = paymentEntries.filter(p => p.payment_method && p.amount);
      if (validPayments.length === 0) {
        toast.error(uiText("Please add at least one payment"));
        setLoading(false);
        return;
      }

      const totalPaid = validPayments.reduce((sum, p) => sum + parseFloat(p.amount), 0);

      // Check for duplicate member by phone number
      const { data: existingMember } = await supabase
        .from("members")
        .select("id, member_id, full_name, member_services(*)")
        .eq("phone_number", formData.phone_number)
        .single();

      let memberId, memberDbId, barcode;

      if (existingMember) {
        // Member exists - add new service only
        toast.info(uiText(`Member ${existingMember.full_name} already exists. Adding new service...`));
        memberId = existingMember.member_id;
        memberDbId = existingMember.id;
        barcode = null; // Use existing barcode
      } else {
        // New member - create full record
        memberId = generateMemberId();
        barcode = generateBarcode();
        
        const { data: newMember, error: memberError } = await supabase
          .from("members")
          .insert([{
            member_id: memberId,
            barcode,
            full_name: formData.full_name,
            gender: formData.gender as 'male' | 'female',
            phone_number: formData.phone_number,
            date_of_birth: formData.date_of_birth || null,
            notes: formData.notes || null,
            is_vip: isVip,
          }])
          .select()
          .single();

        if (memberError) throw memberError;
        memberDbId = newMember.id;
      }

      const startDate = new Date(formData.payment_date);
      const expiryDate = calculateExpiryDate(startDate, formData.subscription_plan);
      const transactionId = crypto.randomUUID();

      // If member exists, deactivate old services in the same zone first
      if (existingMember) {
        const { error: deactivateError } = await supabase
          .from("member_services")
          .update({ is_active: false })
          .eq("member_id", memberDbId)
          .eq("zone", formData.zone as any)
          .eq("is_active", true);

        if (deactivateError) {
          console.error("Error deactivating old service:", deactivateError);
        }
      }

      // Insert service
      const { error: serviceError } = await supabase
        .from("member_services")
        .insert([{
          member_id: memberDbId,
          subscription_plan: formData.subscription_plan as any,
          zone: formData.zone as any,
          start_date: startDate.toISOString().split('T')[0],
          expiry_date: expiryDate.toISOString().split('T')[0],
          coach_name: formData.zone === 'pt' ? formData.coach_name || null : null,
          notes: formData.zone === 'pt' ? `Coach: ${formData.coach_name}` : null,
        }]);

      if (serviceError) throw serviceError;

      // Insert multiple payment receipts with same transaction_id
      const paymentRecords = validPayments.map(payment => ({
        member_id: memberDbId,
        amount: parseFloat(payment.amount),
        payment_method: payment.payment_method as any,
        subscription_plan: formData.subscription_plan as any,
        zone: formData.zone as any,
        transaction_id: transactionId,
        created_at: new Date(formData.payment_date).toISOString(),
      }));

      const { error: paymentError } = await supabase
        .from("payment_receipts")
        .insert(paymentRecords);

      if (paymentError) throw paymentError;

      const message = existingMember 
        ? `Service added for existing member! Total paid: ${totalPaid} AED`
        : `Member registered! Total paid: ${totalPaid} AED`;
      toast.success(uiText(message));
      
      // Fetch the newly created/updated member with services to display card
      const { data: memberWithServices } = await supabase
        .from("members")
        .select("*, member_services(*)")
        .eq("id", memberDbId)
        .single();
      
      if (memberWithServices && !existingMember) {
        // Show digital card for new members only
        const activeService = memberWithServices.member_services?.find((s: any) => s.is_active);
        setNewMemberData({
          ...memberWithServices,
          activeService,
          totalPaid
        });
        setDialogOpen(false);
        setCardDialogOpen(true);
      } else {
        setDialogOpen(false);
        resetForm();
      }
      
      fetchMembers();
    } catch (error: any) {
      toast.error(uiText(getGenericError(error, "Error registering member")));
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      full_name: "",
      gender: "",
      phone_number: "",
      date_of_birth: "",
      subscription_plan: "",
      zone: "",
      notes: "",
      coach_name: "",
      payment_date: format(new Date(), "yyyy-MM-dd"),
    });
    setPaymentEntries([{ payment_method: "", amount: "" }]);
    setIsVip(false);
  };

  const resetEventForm = () => {
    setEventFormData({
      event_type: '',
      event_name: '',
      event_date: '',
      event_time: '',
      venue: '',
      max_capacity: '',
      age_group: '',
      participant_name: '',
      participant_phone: '',
      participant_email: '',
      amount: '',
      payment_method: '',
      notes: ''
    });
  };

  const handleEventSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Insert event registration
      const { data: registration, error: regError } = await supabase
        .from("event_registrations")
        .insert({
          event_type: eventFormData.event_type,
          event_name: eventFormData.event_name,
          event_date: eventFormData.event_date || null,
          event_time: eventFormData.event_time || null,
          venue: eventFormData.venue || null,
          max_capacity: eventFormData.max_capacity ? parseInt(eventFormData.max_capacity) : null,
          age_group: eventFormData.age_group || null,
          participant_name: eventFormData.participant_name,
          participant_phone: eventFormData.participant_phone,
          participant_email: eventFormData.participant_email || null,
          amount: parseFloat(eventFormData.amount),
          payment_method: eventFormData.payment_method,
          payment_status: 'paid',
          notes: eventFormData.notes || null,
          created_by: user.email || "Unknown"
        } as any)
        .select()
        .single();

      if (regError) throw regError;

      // Log in financial audit trail
      await supabase.from("financial_audit_trail").insert({
        record_id: registration.id,
        action_type: "event_registration",
        table_name: "event_registrations",
        action_by: user.email || "Unknown",
        description: `Event registration: ${eventFormData.event_name} - ${eventFormData.participant_name} - AED ${eventFormData.amount}`
      });

      toast.success(uiText(`${eventFormData.event_name} registration successful!`));
      setDialogOpen(false);
      resetEventForm();
      setRegistrationType('membership');
      
    } catch (error: any) {
      console.error("Event registration error:", error);
      toast.error(uiText(getGenericError(error, "Failed to register for event")));
    } finally {
      setLoading(false);
    }
  };

  const addPaymentEntry = () => {
    setPaymentEntries([...paymentEntries, { payment_method: "", amount: "" }]);
  };

  const removePaymentEntry = (index: number) => {
    if (paymentEntries.length > 1) {
      setPaymentEntries(paymentEntries.filter((_, i) => i !== index));
    }
  };

  const updatePaymentEntry = (index: number, field: keyof PaymentEntry, value: string) => {
    const updated = [...paymentEntries];
    updated[index][field] = value;
    setPaymentEntries(updated);
  };

  const getTotalPayment = () => {
    return paymentEntries
      .filter(p => p.amount)
      .reduce((sum, p) => sum + parseFloat(p.amount || "0"), 0);
  };

  // Helper to check if member is expiring soon
  const isMemberExpiringSoon = (member: any) => {
    const today = new Date();
    return member.member_services?.some((s: any) => {
      if (!s.is_active) return false;
      const expiry = new Date(s.expiry_date);
      const daysUntilExpiry = Math.ceil((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      return daysUntilExpiry >= 0 && daysUntilExpiry <= 7;
    });
  };

  // Helper to get earliest expiry date for sorting
  const getEarliestExpiry = (member: any) => {
    const activeServices = member.member_services?.filter((s: any) => s.is_active) || [];
    if (activeServices.length === 0) return new Date(0);
    return new Date(Math.min(...activeServices.map((s: any) => new Date(s.expiry_date).getTime())));
  };

  // Helper function to determine member status
  const getMemberStatus = (member: any) => {
    const activeServices = member.member_services?.filter((s: any) => 
      new Date(s.expiry_date) >= new Date() && s.is_active
    );
    if (!activeServices?.length) return "expired";
    const allFrozen = activeServices.every((s: any) => s.freeze_status === 'frozen');
    if (allFrozen) return "frozen";
    return "active";
  };

  const filteredMembers = useMemo(() => {
    let result = members.filter(m => {
      const matchesSearch = m.full_name.toLowerCase().includes(search.toLowerCase()) ||
        m.member_id.toLowerCase().includes(search.toLowerCase()) ||
        m.phone_number.includes(search);
      
      const matchesZone = filterZone === "all" || 
        m.member_services?.some((s: any) => s.zone === filterZone && s.is_active);
      
      // Handle "expiring" filter option
      let matchesStatus = true;
      if (filterStatus === "active") {
        matchesStatus = getMemberStatus(m) === "active";
      } else if (filterStatus === "expired") {
        matchesStatus = getMemberStatus(m) === "expired";
      } else if (filterStatus === "frozen") {
        matchesStatus = getMemberStatus(m) === "frozen";
      } else if (filterStatus === "expiring") {
        matchesStatus = isMemberExpiringSoon(m);
      }
      
      return matchesSearch && matchesZone && matchesStatus;
    });

    // Apply sorting
    result = [...result].sort((a, b) => {
      switch (sortBy) {
        case "name":
          return a.full_name.localeCompare(b.full_name);
        case "expiry":
          return getEarliestExpiry(a).getTime() - getEarliestExpiry(b).getTime();
        case "expiry_desc":
          return getEarliestExpiry(b).getTime() - getEarliestExpiry(a).getTime();
        case "newest":
        default:
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
    });

    return result;
  }, [members, search, filterZone, filterStatus, sortBy]);

  // Helper function to find active service for a specific zone (for extend renewal)
  const getActiveServiceForZone = (member: any, zone: string) => {
    return member?.member_services?.find((s: any) => 
      s.zone === zone && 
      s.is_active && 
      new Date(s.expiry_date) >= new Date()
    );
  };

  // Calculate renewal preview based on current zone and plan selection
  const renewalPreview = useMemo(() => {
    if (!renewingMember || !formData.zone || !formData.subscription_plan) {
      return null;
    }
    
    const activeService = getActiveServiceForZone(renewingMember, formData.zone);
    const paymentDate = new Date(formData.payment_date);
    
    if (activeService) {
      const currentExpiry = new Date(activeService.expiry_date);
      const daysRemaining = Math.ceil(
        (currentExpiry.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
      );
      
      // Calculate based on selected renewal mode
      const newExpiry = renewalMode === 'extend'
        ? calculateExpiryDate(currentExpiry, formData.subscription_plan)
        : calculateExpiryDate(paymentDate, formData.subscription_plan);
      
      return {
        hasActiveService: true,
        isExtension: renewalMode === 'extend',
        currentExpiry,
        daysRemaining,
        startDate: paymentDate,
        newExpiry
      };
    } else {
      const newExpiry = calculateExpiryDate(paymentDate, formData.subscription_plan);
      return {
        hasActiveService: false,
        isExtension: false,
        startDate: paymentDate,
        newExpiry
      };
    }
  }, [renewingMember, formData.zone, formData.subscription_plan, formData.payment_date, renewalMode]);

  // Helper function to convert zone codes to readable labels
  const getZoneLabel = (zone: string): string => {
    const labels: Record<string, string> = {
      gym: "Gym",
      ladies_gym: "Ladies Gym",
      pt: "Personal Training",
      crossfit: "CrossFit",
      football_student: "Football Academy",
      football_court: "Football Court",
      football: "Football",
      swimming: "Swimming",
      paddle_court: "Paddle Court",
      other: "Other"
    };
    return labels[zone] || zone;
  };

  // Helper function to get service status and color
  const getServiceStatus = (expiryDate: string) => {
    const expiry = new Date(expiryDate);
    const today = new Date();
    const daysUntilExpiry = Math.ceil((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    
    if (daysUntilExpiry < 0) {
      return { status: "expired", color: "bg-destructive/90 text-destructive-foreground" };
    } else if (daysUntilExpiry <= 7) {
      return { status: "expiring", color: "bg-orange-500/90 text-white" };
    }
    return { status: "active", color: "bg-accent/90 text-white" };
  };

  // Calculate statistics
  const stats = {
    total: members.length,
    active: members.filter(m => getMemberStatus(m) === "active").length,
    expired: members.filter(m => getMemberStatus(m) === "expired").length,
    frozen: members.filter(m => getMemberStatus(m) === "frozen").length,
    expiringSoon: members.filter(m => isMemberExpiringSoon(m)).length,
    byZone: {
      gym: { 
        total: members.filter(m => m.member_services?.some((s: any) => s.zone === 'gym')).length,
        active: members.filter(m => m.member_services?.some((s: any) => s.zone === 'gym' && s.is_active && new Date(s.expiry_date) >= new Date())).length,
        expired: members.filter(m => {
          const hasZoneHistory = m.member_services?.some((s: any) => s.zone === 'gym');
          const hasActiveZone = m.member_services?.some((s: any) => s.zone === 'gym' && s.is_active && new Date(s.expiry_date) >= new Date());
          return hasZoneHistory && !hasActiveZone;
        }).length
      },
      ladies_gym: { 
        total: members.filter(m => m.member_services?.some((s: any) => s.zone === 'ladies_gym')).length,
        active: members.filter(m => m.member_services?.some((s: any) => s.zone === 'ladies_gym' && s.is_active && new Date(s.expiry_date) >= new Date())).length,
        expired: members.filter(m => {
          const hasZoneHistory = m.member_services?.some((s: any) => s.zone === 'ladies_gym');
          const hasActiveZone = m.member_services?.some((s: any) => s.zone === 'ladies_gym' && s.is_active && new Date(s.expiry_date) >= new Date());
          return hasZoneHistory && !hasActiveZone;
        }).length
      },
      crossfit: { 
        total: members.filter(m => m.member_services?.some((s: any) => s.zone === 'crossfit')).length,
        active: members.filter(m => m.member_services?.some((s: any) => s.zone === 'crossfit' && s.is_active && new Date(s.expiry_date) >= new Date())).length,
        expired: members.filter(m => {
          const hasZoneHistory = m.member_services?.some((s: any) => s.zone === 'crossfit');
          const hasActiveZone = m.member_services?.some((s: any) => s.zone === 'crossfit' && s.is_active && new Date(s.expiry_date) >= new Date());
          return hasZoneHistory && !hasActiveZone;
        }).length
      },
      football_student: { 
        total: members.filter(m => m.member_services?.some((s: any) => s.zone === 'football_student')).length,
        active: members.filter(m => m.member_services?.some((s: any) => s.zone === 'football_student' && s.is_active && new Date(s.expiry_date) >= new Date())).length,
        expired: members.filter(m => {
          const hasZoneHistory = m.member_services?.some((s: any) => s.zone === 'football_student');
          const hasActiveZone = m.member_services?.some((s: any) => s.zone === 'football_student' && s.is_active && new Date(s.expiry_date) >= new Date());
          return hasZoneHistory && !hasActiveZone;
        }).length
      },
      pt: { 
        total: members.filter(m => m.member_services?.some((s: any) => s.zone === 'pt')).length,
        active: members.filter(m => m.member_services?.some((s: any) => s.zone === 'pt' && s.is_active && new Date(s.expiry_date) >= new Date())).length,
        expired: members.filter(m => {
          const hasZoneHistory = m.member_services?.some((s: any) => s.zone === 'pt');
          const hasActiveZone = m.member_services?.some((s: any) => s.zone === 'pt' && s.is_active && new Date(s.expiry_date) >= new Date());
          return hasZoneHistory && !hasActiveZone;
        }).length
      },
    }
  };

  const statCardsData = [
    {
      title: "Total Members",
      value: stats.total,
      active: stats.active,
      expired: stats.expired,
      icon: Users,
      colorScheme: "performance" as const,
      description: "All registered members",
      trend: stats.total > 0 ? `${((stats.active / stats.total) * 100).toFixed(0)}% active` : null,
    },
    {
      title: "Gym",
      value: stats.byZone.gym.total,
      active: stats.byZone.gym.active,
      expired: stats.byZone.gym.expired,
      icon: Dumbbell,
      colorScheme: "energy" as const,
      description: "Main gym zone",
    },
    {
      title: "Ladies Gym",
      value: stats.byZone.ladies_gym.total,
      active: stats.byZone.ladies_gym.active,
      expired: stats.byZone.ladies_gym.expired,
      icon: Heart,
      colorScheme: "wellness" as const,
      description: "Ladies only zone",
    },
    {
      title: "CrossFit",
      value: stats.byZone.crossfit.total,
      active: stats.byZone.crossfit.active,
      expired: stats.byZone.crossfit.expired,
      icon: Activity,
      colorScheme: "power" as const,
      description: "High intensity training",
    },
    {
      title: "Football Academy",
      value: stats.byZone.football_student.total,
      active: stats.byZone.football_student.active,
      expired: stats.byZone.football_student.expired,
      icon: Trophy,
      colorScheme: "performance" as const,
      description: "Student football zone",
    },
    {
      title: "Personal Training",
      value: stats.byZone.pt.total,
      active: stats.byZone.pt.active,
      expired: stats.byZone.pt.expired,
      icon: UserCheck,
      colorScheme: "energy" as const,
      description: "One-on-one coaching",
    },
  ];

  const getWelcomeMessage = (member: any) => {
    const activeService = member.member_services?.find((s: any) => 
      new Date(s.expiry_date) >= new Date() && s.is_active
    );
    
    if (activeService) {
      return `Welcome to Asatheer Sports Academy, ${member.full_name}!\n\nYour membership details:\nID: ${member.member_id}\nZone: ${activeService.zone.replace('_', ' ').toUpperCase()}\nPlan: ${activeService.subscription_plan.replace('_', ' ')}\nExpires: ${new Date(activeService.expiry_date).toLocaleDateString()}\n\nWe're excited to have you with us!`;
    }
    
    return `Hello ${member.full_name},\n\nThank you for being a member of Asatheer Sports Academy!\n\nMember ID: ${member.member_id}\n\nContact us anytime for assistance.`;
  };

  const handleEditMember = (member: any) => {
    setEditingMember(member);
    setIsVip(member.is_vip || false);
    setFormData({
      full_name: member.full_name,
      gender: member.gender,
      phone_number: member.phone_number,
      date_of_birth: member.date_of_birth || "",
      subscription_plan: "",
      zone: "",
      notes: member.notes || "",
      coach_name: "",
      payment_date: format(new Date(), "yyyy-MM-dd"),
    });
    setEditDialogOpen(true);
  };

  const handleUpdateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await supabase
        .from("members")
        .update({
          full_name: formData.full_name,
          gender: formData.gender as 'male' | 'female',
          phone_number: formData.phone_number,
          date_of_birth: formData.date_of_birth || null,
          notes: formData.notes || null,
          is_vip: isVip,
        })
        .eq("id", editingMember.id);

      if (error) throw error;

      toast.success(uiText("Member updated successfully"));
      setEditDialogOpen(false);
      setEditingMember(null);
      resetForm();
      fetchMembers();
    } catch (error: any) {
      toast.error(uiText(getGenericError(error, "Error updating member")));
    } finally {
      setLoading(false);
    }
  };

  const handleRenewMembership = (member: any) => {
    setRenewingMember(member);
    setRenewalMode('extend'); // Default to extend mode
    // Pre-fill from member's most recent active service
    const activeServices = (member.member_services || [])
      .filter((s: any) => s.is_active)
      .sort((a: any, b: any) => new Date(b.expiry_date).getTime() - new Date(a.expiry_date).getTime());
    const latest = activeServices[0];
    setFormData({
      ...formData,
      full_name: member.full_name,
      phone_number: member.phone_number,
      subscription_plan: latest?.subscription_plan || "",
      zone: latest?.zone || "",
      coach_name: latest?.coach_name || "",
      payment_date: format(new Date(), "yyyy-MM-dd"),
    });
    setRenewDialogOpen(true);
  };

  const handleRenewalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate before any DB call
    if (!renewingMember) {
      toast.error(uiText("No member selected for renewal"));
      return;
    }
    if (!formData.zone || !formData.subscription_plan) {
      toast.error(uiText("Please select a zone and subscription plan before renewing"));
      return;
    }
    if (formData.zone === 'pt' && !formData.coach_name) {
      toast.error(uiText("Please select a coach for Personal Training"));
      return;
    }
    const validPayments = paymentEntries.filter(p => p.payment_method && p.amount && parseFloat(p.amount) > 0);
    if (validPayments.length === 0) {
      toast.error(uiText("Please add at least one payment"));
      return;
    }

    setLoading(true);

    try {
      const totalPaid = validPayments.reduce((sum, p) => sum + parseFloat(p.amount), 0);
      
      // Check for active service in the selected zone for EXTEND RENEWAL
      const activeService = getActiveServiceForZone(renewingMember, formData.zone);
      
      let startDate: Date;
      let expiryDate: Date;
      
      if (activeService && renewalMode === 'extend') {
        // EXTEND: Add duration on top of current expiry
        startDate = new Date(formData.payment_date);
        expiryDate = calculateExpiryDate(new Date(activeService.expiry_date), formData.subscription_plan);
      } else {
        // RESET/FRESH: Start from payment date
        startDate = new Date(formData.payment_date);
        expiryDate = calculateExpiryDate(startDate, formData.subscription_plan);
      }
      
      const transactionId = crypto.randomUUID();

      // DEACTIVATE OLD SERVICES IN THE SAME ZONE FIRST
      const { error: deactivateError } = await supabase
        .from("member_services")
        .update({ is_active: false })
        .eq("member_id", renewingMember.id)
        .eq("zone", formData.zone as any)
        .eq("is_active", true);

      if (deactivateError) {
        console.error("Error deactivating old service:", deactivateError);
      }

      // Add new service
      const { error: serviceError } = await supabase
        .from("member_services")
        .insert([{
          member_id: renewingMember.id,
          subscription_plan: formData.subscription_plan as any,
          zone: formData.zone as any,
          start_date: startDate.toISOString().split('T')[0],
          expiry_date: expiryDate.toISOString().split('T')[0],
          coach_name: formData.zone === 'pt' ? formData.coach_name || null : null,
          notes: formData.zone === 'pt' ? `Coach: ${formData.coach_name}` : null,
        }]);

      if (serviceError) throw serviceError;

      // Insert payment receipts
      const paymentRecords = validPayments.map(payment => ({
        member_id: renewingMember.id,
        amount: parseFloat(payment.amount),
        payment_method: payment.payment_method as any,
        subscription_plan: formData.subscription_plan as any,
        zone: formData.zone as any,
        transaction_id: transactionId,
        created_at: new Date(formData.payment_date).toISOString(),
      }));

      const { error: paymentError } = await supabase
        .from("payment_receipts")
        .insert(paymentRecords);

      if (paymentError) throw paymentError;

      toast.success(uiText(`Membership renewed! Total paid: ${totalPaid} AED`));
      setRenewDialogOpen(false);
      setRenewingMember(null);
      resetForm();
      fetchMembers();
    } catch (error: any) {
      toast.error(uiText(getGenericError(error, "Error renewing membership")));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteMember = async (memberId: string) => {
    try {
      const { error } = await supabase
        .from('members')
        .delete()
        .eq('id', memberId);
      
      if (error) throw error;
      
      toast.success(uiText("Member deleted successfully"));
      fetchMembers();
      setDeletingMember(null);
    } catch (error) {
      console.error('Error deleting member:', error);
      toast.error(uiText("Failed to delete member"));
    }
  };

  const handleAddService = (member: any) => {
    setAddingServiceMember(member);
    setFormData({
      ...formData,
      zone: "",
      subscription_plan: "",
      coach_name: "",
      payment_date: format(new Date(), "yyyy-MM-dd"),
      notes: ""
    });
    setPaymentEntries([{ payment_method: "", amount: "" }]);
    setAddServiceDialogOpen(true);
  };

  const handleAddServiceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addingServiceMember) return;

    // Validate before any DB call
    if (!formData.zone || !formData.subscription_plan) {
      toast.error(uiText("Please select a zone and subscription plan"));
      return;
    }
    if (formData.zone === 'pt' && !formData.coach_name) {
      toast.error(uiText("Please select a coach for Personal Training"));
      return;
    }
    const validPayments = paymentEntries.filter(p => p.payment_method && p.amount && parseFloat(p.amount) > 0);
    if (validPayments.length === 0) {
      toast.error(uiText("Please add at least one payment"));
      return;
    }

    setLoading(true);
    try {
      const totalPaid = validPayments.reduce((sum, p) => sum + parseFloat(p.amount), 0);
      const startDate = new Date(formData.payment_date);
      const expiryDate = calculateExpiryDate(startDate, formData.subscription_plan);
      const transactionId = crypto.randomUUID();

      // DEACTIVATE OLD SERVICES IN THE SAME ZONE FIRST
      const { error: deactivateError } = await supabase
        .from("member_services")
        .update({ is_active: false })
        .eq("member_id", addingServiceMember.id)
        .eq("zone", formData.zone as any)
        .eq("is_active", true);

      if (deactivateError) {
        console.error("Error deactivating old service:", deactivateError);
      }

      // Insert new service
      const { error: serviceError } = await supabase
        .from("member_services")
        .insert([{
          member_id: addingServiceMember.id,
          subscription_plan: formData.subscription_plan as any,
          zone: formData.zone as any,
          start_date: startDate.toISOString().split('T')[0],
          expiry_date: expiryDate.toISOString().split('T')[0],
          coach_name: formData.zone === 'pt' ? formData.coach_name || null : null,
          notes: formData.zone === 'pt' ? `Coach: ${formData.coach_name}` : null,
        }]);

      if (serviceError) throw serviceError;

      // Insert payment receipts
      const paymentRecords = validPayments.map(payment => ({
        member_id: addingServiceMember.id,
        amount: parseFloat(payment.amount),
        payment_method: payment.payment_method as any,
        subscription_plan: formData.subscription_plan as any,
        zone: formData.zone as any,
        transaction_id: transactionId,
        created_at: new Date(formData.payment_date).toISOString(),
      }));

      const { error: paymentError } = await supabase
        .from("payment_receipts")
        .insert(paymentRecords);

      if (paymentError) throw paymentError;

      toast.success(uiText(`New service added for ${addingServiceMember.full_name}! Total: ${totalPaid} AED`));
      setAddServiceDialogOpen(false);
      setAddingServiceMember(null);
      resetForm();
      fetchMembers();
    } catch (error: any) {
      toast.error(uiText(getGenericError(error, "Error adding service")));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 dashboard-section">
      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-primary/10 via-accent/5 to-transparent p-8 border border-border/50">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex items-center justify-center w-16 h-16 rounded-full bg-accent/10 border-2 border-accent/20">
              <Users className="h-8 w-8 text-accent" />
            </div>
            <div>
              <h1 className="text-4xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">{uiText("Manage Academy Members")}</h1>
              <p className="text-muted-foreground text-lg mt-1">{uiText("Complete member management and registration system")}</p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="text-right hidden md:block">
              <p className="text-sm text-muted-foreground">{uiText("Total Active")}</p>
              <p className="text-2xl font-bold text-accent">
                {uiText(stats.active)}
              </p>
            </div>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button size="lg" className="bg-accent hover:bg-accent/90">
                  <Plus className="h-5 w-5 mr-2" />{uiText("Register Member")}</Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{uiText("New Registration")}</DialogTitle>
                </DialogHeader>
                
                {/* Registration Type Toggle */}
                <div className="flex gap-2 p-4 bg-muted/30 rounded-lg">
                  <Button
                    type="button"
                    variant={registrationType === 'membership' ? 'default' : 'outline'}
                    onClick={() => setRegistrationType('membership')}
                    className="flex-1"
                  >
                    <UserCheck className="h-4 w-4 mr-2" />{uiText("Regular Membership")}</Button>
                  <Button
                    type="button"
                    variant={registrationType === 'event' ? 'default' : 'outline'}
                    onClick={() => setRegistrationType('event')}
                    className="flex-1"
                  >
                    <Calendar className="h-4 w-4 mr-2" />{uiText("Custom Event / Other")}</Button>
                </div>

                {registrationType === 'event' ? (
                  // EVENT REGISTRATION FORM
                  <form onSubmit={handleEventSubmit} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="event_type">{uiText("Event Type *")}</Label>
                      <Select
                        value={eventFormData.event_type}
                        onValueChange={(value) => setEventFormData({ ...eventFormData, event_type: value })}
                        required
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={uiText("Select event type")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="workshop">{uiText("🧘 Workshop / Class")}</SelectItem>
                          <SelectItem value="camp">{uiText("⛺ Camp (Multi-day)")}</SelectItem>
                          <SelectItem value="tournament">{uiText("🏆 Tournament")}</SelectItem>
                          <SelectItem value="seminar">{uiText("📚 Seminar / Lecture")}</SelectItem>
                          <SelectItem value="day_pass">{uiText("🎫 Day Pass / Guest")}</SelectItem>
                          <SelectItem value="private_session">{uiText("👤 Private Session")}</SelectItem>
                          <SelectItem value="custom">{uiText("✨ Custom Event")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="event_name">{uiText("Event Name *")}</Label>
                      <Input
                        id="event_name"
                        placeholder={uiText("e.g., Summer Football Camp, Yoga Workshop")}
                        value={eventFormData.event_name}
                        onChange={(e) => setEventFormData({ ...eventFormData, event_name: e.target.value })}
                        required
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="event_date">{uiText("Event Date *")}</Label>
                        <Input
                          id="event_date"
                          type="date"
                          value={eventFormData.event_date}
                          onChange={(e) => setEventFormData({ ...eventFormData, event_date: e.target.value })}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="event_time">{uiText("Event Time")}</Label>
                        <Input
                          id="event_time"
                          type="time"
                          value={eventFormData.event_time}
                          onChange={(e) => setEventFormData({ ...eventFormData, event_time: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="venue">{uiText("Venue / Location")}</Label>
                        <Select
                          value={eventFormData.venue}
                          onValueChange={(value) => setEventFormData({ ...eventFormData, venue: value })}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder={uiText("Select venue")} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="main_hall">{uiText("Main Gym Hall")}</SelectItem>
                            <SelectItem value="ladies_gym">{uiText("Ladies Gym Area")}</SelectItem>
                            <SelectItem value="football_court">{uiText("Football Court")}</SelectItem>
                            <SelectItem value="swimming_pool">{uiText("Swimming Pool")}</SelectItem>
                            <SelectItem value="basketball_court">{uiText("Basketball Court")}</SelectItem>
                            <SelectItem value="paddle_court">{uiText("Paddle Court")}</SelectItem>
                            <SelectItem value="crossfit_area">{uiText("CrossFit Area")}</SelectItem>
                            <SelectItem value="outdoor">{uiText("Outdoor Area")}</SelectItem>
                            <SelectItem value="conference_room">{uiText("Conference Room")}</SelectItem>
                            <SelectItem value="other">{uiText("Other")}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="age_group">{uiText("Age Group")}</Label>
                        <Select
                          value={eventFormData.age_group}
                          onValueChange={(value) => setEventFormData({ ...eventFormData, age_group: value })}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder={uiText("Select age group")} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="kids">{uiText("Kids (5-12)")}</SelectItem>
                            <SelectItem value="youth">{uiText("Youth (13-17)")}</SelectItem>
                            <SelectItem value="adults">{uiText("Adults (18-59)")}</SelectItem>
                            <SelectItem value="seniors">{uiText("Seniors (60+)")}</SelectItem>
                            <SelectItem value="all_ages">{uiText("All Ages")}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="max_capacity">{uiText("Max Capacity (Optional)")}</Label>
                      <Input
                        id="max_capacity"
                        type="number"
                        min="1"
                        placeholder={uiText("e.g., 20")}
                        value={eventFormData.max_capacity}
                        onChange={(e) => setEventFormData({ ...eventFormData, max_capacity: e.target.value })}
                      />
                    </div>

                    <div className="border-t pt-4 mt-4">
                      <h4 className="font-semibold mb-3 flex items-center gap-2">
                        <User className="h-4 w-4" />{uiText("Participant Information")}</h4>
                      
                      <div className="space-y-2">
                        <Label htmlFor="participant_name">{uiText("Full Name *")}</Label>
                        <Input
                          id="participant_name"
                          value={eventFormData.participant_name}
                          onChange={(e) => setEventFormData({ ...eventFormData, participant_name: e.target.value })}
                          required
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4 mt-3">
                        <div className="space-y-2">
                          <Label htmlFor="participant_phone">{uiText("Phone Number *")}</Label>
                          <Input
                            id="participant_phone"
                            value={eventFormData.participant_phone}
                            onChange={(e) => setEventFormData({ ...eventFormData, participant_phone: e.target.value })}
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="participant_email">{uiText("Email (Optional)")}</Label>
                          <Input
                            id="participant_email"
                            type="email"
                            value={eventFormData.participant_email}
                            onChange={(e) => setEventFormData({ ...eventFormData, participant_email: e.target.value })}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="border-t pt-4 mt-4">
                      <h4 className="font-semibold mb-3 flex items-center gap-2">
                        <DollarSign className="h-4 w-4" />{uiText("Payment Details")}</h4>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="event_amount">{uiText("Amount (AED) *")}</Label>
                          <Input
                            id="event_amount"
                            type="number"
                            min="0"
                            step="0.01"
                            value={eventFormData.amount}
                            onChange={(e) => setEventFormData({ ...eventFormData, amount: e.target.value })}
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="event_payment_method">{uiText("Payment Method *")}</Label>
                          <Select
                            value={eventFormData.payment_method}
                            onValueChange={(value) => setEventFormData({ ...eventFormData, payment_method: value })}
                            required
                          >
                            <SelectTrigger>
                              <SelectValue placeholder={uiText("Select method")} />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="cash">{uiText("Cash")}</SelectItem>
                              <SelectItem value="card">{uiText("Card")}</SelectItem>
                              <SelectItem value="online">{uiText("Online Transfer")}</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="event_notes">{uiText("Additional Notes")}</Label>
                      <Textarea
                        id="event_notes"
                        placeholder={uiText("Special requirements, medical info, etc.")}
                        value={eventFormData.notes}
                        onChange={(e) => setEventFormData({ ...eventFormData, notes: e.target.value })}
                        rows={3}
                      />
                    </div>

                    <Button type="submit" className="w-full" disabled={loading}>
                      {uiText(loading ? "Registering..." : "Complete Event Registration")}
                    </Button>
                  </form>
                ) : (
                  // REGULAR MEMBERSHIP FORM
                  <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="full_name">{uiText("Full Name *")}</Label>
                      <Input
                        id="full_name"
                        value={formData.full_name}
                        onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="gender">{uiText("Gender *")}</Label>
                      <Select
                        value={formData.gender}
                        onValueChange={(value) => setFormData({ ...formData, gender: value })}
                        required
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={uiText("Select gender")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="male">{uiText("Male")}</SelectItem>
                          <SelectItem value="female">{uiText("Female")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="phone_number">{uiText("Phone Number *")}</Label>
                      <Input
                        id="phone_number"
                        value={formData.phone_number}
                        onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="date_of_birth">{uiText("Date of Birth")}</Label>
                      <Input
                        id="date_of_birth"
                        type="date"
                        value={formData.date_of_birth}
                        onChange={(e) => setFormData({ ...formData, date_of_birth: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="payment_date">{uiText("Payment Date *")}</Label>
                    <Input
                      id="payment_date"
                      type="date"
                      value={formData.payment_date}
                      onChange={(e) => setFormData({ ...formData, payment_date: e.target.value })}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="zone">{uiText("Zone *")}</Label>
                      <Select
                        value={formData.zone}
                        onValueChange={(value) => setFormData({ ...formData, zone: value })}
                        required
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={uiText("Select zone")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="gym">{uiText("🏋️ Gym")}</SelectItem>
                          <SelectItem value="ladies_gym">{uiText("👩 Ladies Gym")}</SelectItem>
                          <SelectItem value="pt">{uiText("💪 PT (Personal Training)")}</SelectItem>
                          <SelectItem value="crossfit">{uiText("🏃 CrossFit")}</SelectItem>
                          <SelectItem value="football">{uiText("⚽ Football Academy")}</SelectItem>
                          <SelectItem value="football_court">{uiText("⚽ Football Court")}</SelectItem>
                          <SelectItem value="swimming">{uiText("🏊 Swimming")}</SelectItem>
                          <SelectItem value="paddle_court">{uiText("🎾 Paddle Court")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="subscription_plan">{uiText("Subscription Plan *")}</Label>
                      <Select
                        value={formData.subscription_plan}
                        onValueChange={(value) => setFormData({ ...formData, subscription_plan: value })}
                        required
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={uiText("Select plan")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1_day">{uiText("1 Day")}</SelectItem>
                          <SelectItem value="1_month">{uiText("1 Month")}</SelectItem>
                          <SelectItem value="2_months">{uiText("2 Months")}</SelectItem>
                          <SelectItem value="3_months">{uiText("3 Months")}</SelectItem>
                          <SelectItem value="6_months">{uiText("6 Months")}</SelectItem>
                          <SelectItem value="1_year">{uiText("1 Year")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {formData.zone === 'pt' && (
                    <div className="space-y-2">
                      <Label htmlFor="coach_name">{uiText("Coach Name")}</Label>
                      <Input
                        id="coach_name"
                        value={formData.coach_name}
                        onChange={(e) => setFormData({ ...formData, coach_name: e.target.value })}
                        placeholder={uiText("Enter coach's name")}
                      />
                    </div>
                  )}

                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <Label>{uiText("Payment Details *")}</Label>
                      <Button type="button" variant="outline" size="sm" onClick={addPaymentEntry}>
                        <Plus className="h-4 w-4 mr-1" />{uiText("Add Payment")}</Button>
                    </div>

                    {uiText(paymentEntries.map((entry, index) => (
                      <div key={index} className="border rounded-lg p-4 space-y-3">
                        <div className="flex justify-between items-center">
                          <span className="text-sm font-medium">{uiText("Payment ")}{uiText(index + 1)}</span>
                          {uiText(paymentEntries.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removePaymentEntry(index)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          ))}
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-2">
                            <Label>{uiText("Payment Method")}</Label>
                            <Select
                              value={entry.payment_method}
                              onValueChange={(value) => updatePaymentEntry(index, "payment_method", value)}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder={uiText("Select method")} />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="cash">{uiText("Cash")}</SelectItem>
                                <SelectItem value="card">{uiText("Card")}</SelectItem>
                                <SelectItem value="online">{uiText("Online")}</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label>{uiText("Amount (AED)")}</Label>
                            <Input
                              type="number"
                              step="0.01"
                              value={entry.amount}
                              onChange={(e) => updatePaymentEntry(index, "amount", e.target.value)}
                              placeholder={uiText("0.00")}
                            />
                          </div>
                        </div>
                      </div>
                    )))}

                    <div className="bg-muted p-3 rounded-lg">
                      <div className="flex justify-between items-center">
                        <span className="font-semibold">{uiText("Total Payment:")}</span>
                        <span className="text-lg font-bold">{uiText(getTotalPayment().toFixed(2))}{uiText(" AED")}</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="notes">{uiText("Notes")}</Label>
                    <Textarea
                      id="notes"
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      rows={3}
                    />
                  </div>

                  {uiText(isAdmin && (
                    <div className="flex items-center space-x-2 p-3 rounded-lg border border-yellow-300 bg-yellow-50 dark:bg-yellow-900/20 dark:border-yellow-700">
                      <Checkbox
                        id="is_vip"
                        checked={isVip}
                        onCheckedChange={(checked) => setIsVip(checked === true)}
                      />
                      <Label htmlFor="is_vip" className="flex items-center gap-2 cursor-pointer">
                        <Crown className="h-4 w-4 text-yellow-600" />
                        <span className="font-medium">{uiText("VIP Pass")}</span>
                        <span className="text-xs text-muted-foreground">{uiText("(Payment NOT recorded in reports)")}</span>
                      </Label>
                    </div>
                  ))}

                    <Button type="submit" className="w-full" disabled={loading}>
                      {uiText(loading ? "Registering..." : "Register Member")}
                    </Button>
                  </form>
                )}
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>

      {/* Statistics Section */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-semibold">{uiText("Membership Overview")}</h2>
        </div>
        
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {statCardsData.map((stat) => (
            <Card 
              key={stat.title}
              className={cn(
                "stat-card-hover relative overflow-hidden",
                "border-l-4",
                stat.colorScheme === "energy" && "border-l-accent glow-green",
                stat.colorScheme === "performance" && "border-l-primary glow-blue",
                stat.colorScheme === "wellness" && "border-l-[hsl(var(--wellness))]",
                stat.colorScheme === "power" && "border-l-[hsl(var(--power))] glow-orange"
              )}
            >
              {/* Gradient overlay */}
              <div 
                className={cn(
                  "absolute top-0 right-0 w-32 h-32 opacity-5 blur-2xl rounded-full",
                  stat.colorScheme === "energy" && "bg-accent",
                  stat.colorScheme === "performance" && "bg-primary",
                  stat.colorScheme === "wellness" && "bg-[hsl(var(--wellness))]",
                  stat.colorScheme === "power" && "bg-[hsl(var(--power))]"
                )}
              />
              
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {uiText(stat.title)}
                </CardTitle>
                <div 
                  className={cn(
                    "p-2 rounded-lg",
                    stat.colorScheme === "energy" && "bg-accent/10 text-accent",
                    stat.colorScheme === "performance" && "bg-primary/10 text-primary",
                    stat.colorScheme === "wellness" && "bg-[hsl(var(--wellness))]/10 text-[hsl(var(--wellness))]",
                    stat.colorScheme === "power" && "bg-[hsl(var(--power))]/10 text-[hsl(var(--power))]"
                  )}
                >
                  <stat.icon className="h-5 w-5" />
                </div>
              </CardHeader>
              
              <CardContent>
                <div className="stat-number text-3xl font-bold mb-2">
                  {uiText(stat.value)}
                </div>
                
                {/* Active/Expired breakdown */}
                <div className="flex items-center gap-3 text-xs">
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 rounded-full bg-accent" />
                    <span className="text-accent font-medium">{uiText("Active: ")}{uiText(stat.active)}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 rounded-full bg-destructive" />
                    <span className="text-destructive font-medium">{uiText("Expired: ")}{uiText(stat.expired)}</span>
                  </div>
                </div>
                
                {stat.description && (
                  <p className="text-xs text-muted-foreground mt-2">
                    {stat.description}
                  </p>
                )}
                
                {uiText(stat.trend && (
                  <p className="text-xs font-medium text-accent mt-2 flex items-center gap-1">
                    <TrendingUp className="h-3 w-3" />
                    {uiText(stat.trend)}
                  </p>
                ))}
                
                {/* Progress bar for active percentage */}
                {uiText(stat.value > 0 && (
                  <div className="mt-3">
                    <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                      <div 
                        className={cn(
                          "h-full rounded-full transition-all duration-500",
                          stat.colorScheme === "energy" && "bg-accent",
                          stat.colorScheme === "performance" && "bg-primary",
                          stat.colorScheme === "wellness" && "bg-[hsl(var(--wellness))]",
                          stat.colorScheme === "power" && "bg-[hsl(var(--power))]"
                        )}
                        style={{ width: `${(stat.active / stat.value) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Add subtle separator */}
      <div className="h-px bg-gradient-to-r from-transparent via-border to-transparent" />

      {/* Filters Section - Using new MemberFilters component */}
      <MemberFilters
        search={search}
        onSearchChange={setSearch}
        filterZone={filterZone}
        onFilterZoneChange={setFilterZone}
        filterStatus={filterStatus}
        onFilterStatusChange={setFilterStatus}
        sortBy={sortBy}
        onSortByChange={setSortBy}
        stats={{
          total: filteredMembers.length,
          active: filteredMembers.filter(m => getMemberStatus(m) === "active").length,
          expired: filteredMembers.filter(m => getMemberStatus(m) === "expired").length,
          frozen: filteredMembers.filter(m => getMemberStatus(m) === "frozen").length,
          expiringSoon: filteredMembers.filter(m => isMemberExpiringSoon(m)).length
        }}
        members={members}
        filteredMembers={filteredMembers}
      />

      {/* Members Card Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {uiText(filteredMembers.map((member) => (
          <MemberCard
            key={member.id}
            member={member}
            onRenew={handleRenewMembership}
            onViewDetails={(m) => {
              setSelectedMember(m);
              setDetailsSheetOpen(true);
            }}
          />
        )))}
      </div>

      {uiText(filteredMembers.length === 0 && (
        <Card className="py-12">
          <CardContent className="text-center">
            <Users className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium text-muted-foreground">{uiText("No members found")}</h3>
            <p className="text-sm text-muted-foreground mt-1">{uiText("Try adjusting your search or filters")}</p>
          </CardContent>
        </Card>
      ))}

      {/* Member Details Side Sheet */}
      <MemberDetailsSheet
        member={selectedMember}
        open={detailsSheetOpen}
        onOpenChange={setDetailsSheetOpen}
        onRenew={handleRenewMembership}
        onAddService={handleAddService}
        onViewCard={(m) => {
          setViewingMember(m);
          setViewCardDialogOpen(true);
        }}
        onEdit={handleEditMember}
        onDelete={handleDeleteMember}
        isAdmin={isAdmin}
      />

      {/* Edit Member Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{uiText("Edit Member")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdateMember} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit_full_name">{uiText("Full Name *")}</Label>
                <Input
                  id="edit_full_name"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_gender">{uiText("Gender *")}</Label>
                <Select
                  value={formData.gender}
                  onValueChange={(value) => setFormData({ ...formData, gender: value })}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder={uiText("Select gender")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">{uiText("Male")}</SelectItem>
                    <SelectItem value="female">{uiText("Female")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit_phone_number">{uiText("Phone Number *")}</Label>
                <Input
                  id="edit_phone_number"
                  value={formData.phone_number}
                  onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_date_of_birth">{uiText("Date of Birth")}</Label>
                <Input
                  id="edit_date_of_birth"
                  type="date"
                  value={formData.date_of_birth}
                  onChange={(e) => setFormData({ ...formData, date_of_birth: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit_notes">{uiText("Notes")}</Label>
              <Textarea
                id="edit_notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={3}
              />
            </div>

            {uiText(isAdmin && (
              <div className="flex items-center space-x-2 p-3 rounded-lg border border-yellow-300 bg-yellow-50 dark:bg-yellow-900/20 dark:border-yellow-700">
                <Checkbox
                  id="edit_is_vip"
                  checked={isVip}
                  onCheckedChange={(checked) => setIsVip(checked === true)}
                />
                <Label htmlFor="edit_is_vip" className="flex items-center gap-2 cursor-pointer">
                  <Crown className="h-4 w-4 text-yellow-600" />
                  <span className="font-medium">{uiText("VIP Pass")}</span>
                  <span className="text-xs text-muted-foreground">{uiText("(Payment NOT recorded in reports)")}</span>
                </Label>
              </div>
            ))}

            <Button type="submit" className="w-full" disabled={loading}>
              {uiText(loading ? "Updating..." : "Update Member")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Renew Membership Dialog */}
      <Dialog open={renewDialogOpen} onOpenChange={setRenewDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{uiText("Renew Membership - ")}{renewingMember?.full_name}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRenewalSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="renew_zone">{uiText("Zone *")}</Label>
                <Select
                  value={formData.zone}
                  onValueChange={(value) => setFormData({ ...formData, zone: value })}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder={uiText("Select zone")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="gym">{uiText("Gym")}</SelectItem>
                    <SelectItem value="ladies_gym">{uiText("Ladies Gym")}</SelectItem>
                    <SelectItem value="pt">{uiText("PT (Personal Training)")}</SelectItem>
                    <SelectItem value="crossfit">{uiText("CrossFit")}</SelectItem>
                    <SelectItem value="football_student">{uiText("Football Academy")}</SelectItem>
                    <SelectItem value="football_court">{uiText("Football Court")}</SelectItem>
                    <SelectItem value="swimming">{uiText("Swimming")}</SelectItem>
                    <SelectItem value="paddle_court">{uiText("Paddle Court")}</SelectItem>
                    <SelectItem value="other">{uiText("Other")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="renew_subscription_plan">{uiText("Subscription Plan *")}</Label>
                <Select
                  value={formData.subscription_plan}
                  onValueChange={(value) => setFormData({ ...formData, subscription_plan: value })}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder={uiText("Select plan")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1_day">{uiText("1 Day")}</SelectItem>
                    <SelectItem value="1_month">{uiText("1 Month")}</SelectItem>
                    <SelectItem value="2_months">{uiText("2 Months")}</SelectItem>
                    <SelectItem value="3_months">{uiText("3 Months")}</SelectItem>
                    <SelectItem value="6_months">{uiText("6 Months")}</SelectItem>
                    <SelectItem value="1_year">{uiText("1 Year")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {formData.zone === 'pt' && (
              <div className="space-y-2">
                <Label htmlFor="renew_coach_name">{uiText("Coach Name")}</Label>
                <Input
                  id="renew_coach_name"
                  value={formData.coach_name}
                  onChange={(e) => setFormData({ ...formData, coach_name: e.target.value })}
                  placeholder={uiText("Enter coach's name")}
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="renew_payment_date">{uiText("Payment Date *")}</Label>
              <Input
                id="renew_payment_date"
                type="date"
                value={formData.payment_date}
                onChange={(e) => setFormData({ ...formData, payment_date: e.target.value })}
                max={format(new Date(), "yyyy-MM-dd")}
                required
              />
              <p className="text-xs text-muted-foreground">{uiText("Select the actual date the payment was made")}</p>
            </div>

            {/* Renewal Preview Section */}
            {uiText(renewalPreview && (
              <div className={cn(
                "rounded-lg border p-4 space-y-3",
                renewalPreview.isExtension 
                  ? "bg-accent/5 border-accent/30" 
                  : "bg-muted/50 border-border"
              )}>
                {/* Toggle for extend/reset mode - only show if active service exists */}
                {uiText(renewalPreview.hasActiveService && (
                  <div className="flex items-center justify-between pb-3 border-b border-border/50">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="bg-accent/10 text-accent border-accent/30">
                        <Calendar className="h-3 w-3 mr-1" />{uiText("Active Membership")}</Badge>
                      <span className="text-sm text-muted-foreground">{uiText("Expires: ")}{uiText(format(renewalPreview.currentExpiry!, 'dd/MM/yyyy'))}{uiText(" (")}{uiText(renewalPreview.daysRemaining)}{uiText(" days left)")}</span>
                    </div>
                  </div>
                ))}

                {/* Mode Toggle */}
                {uiText(renewalPreview.hasActiveService && (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant={renewalMode === 'extend' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setRenewalMode('extend')}
                      className={cn(
                        "flex-1",
                        renewalMode === 'extend' && "bg-accent hover:bg-accent/90"
                      )}
                    >
                      <TrendingUp className="h-4 w-4 mr-2" />{uiText("Extend (Add to Current)")}</Button>
                    <Button
                      type="button"
                      variant={renewalMode === 'reset' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setRenewalMode('reset')}
                      className="flex-1"
                    >
                      <Calendar className="h-4 w-4 mr-2" />{uiText("Reset (Start Fresh)")}</Button>
                  </div>
                ))}
                
                <div className="grid grid-cols-2 gap-4 text-sm">
                  {uiText(renewalPreview.isExtension ? (
                    <>
                      <div>
                        <span className="text-muted-foreground">{uiText("Current Expiry:")}</span>
                        <p className="font-medium">
                          {uiText(format(renewalPreview.currentExpiry!, 'dd/MM/yyyy'))}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">{uiText("+ Plan Duration:")}</span>
                        <p className="font-medium">
                          {uiText(formData.subscription_plan.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()))}
                        </p>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <span className="text-muted-foreground">{uiText("Start Date:")}</span>
                        <p className="font-medium">{uiText(format(renewalPreview.startDate!, 'dd/MM/yyyy'))}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">{uiText("Plan:")}</span>
                        <p className="font-medium">
                          {uiText(formData.subscription_plan.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()))}
                        </p>
                      </div>
                    </>
                  ))}
                </div>
                
                <div className="border-t border-border/50 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">{uiText("New Expiry Date:")}</span>
                    <span className="text-lg font-bold text-accent">
                      {uiText(format(renewalPreview.newExpiry, 'dd/MM/yyyy'))}{uiText(" ✓")}</span>
                  </div>
                  {uiText(renewalPreview.hasActiveService && !renewalPreview.isExtension && (
                    <p className="text-xs text-orange-500 mt-1">{uiText("⚠️ Reset mode: ")}{uiText(renewalPreview.daysRemaining)}{uiText(" remaining days will be lost")}</p>
                  ))}
                </div>
              </div>
            ))}

            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <Label>{uiText("Payment Details *")}</Label>
                <Button type="button" variant="outline" size="sm" onClick={addPaymentEntry}>
                  <Plus className="h-4 w-4 mr-1" />{uiText("Add Payment")}</Button>
              </div>

              {uiText(paymentEntries.map((entry, index) => (
                <div key={index} className="border rounded-lg p-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium">{uiText("Payment ")}{uiText(index + 1)}</span>
                    {uiText(paymentEntries.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removePaymentEntry(index)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label>{uiText("Payment Method")}</Label>
                      <Select
                        value={entry.payment_method}
                        onValueChange={(value) => updatePaymentEntry(index, "payment_method", value)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={uiText("Select method")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="cash">{uiText("Cash")}</SelectItem>
                          <SelectItem value="card">{uiText("Card")}</SelectItem>
                          <SelectItem value="bank_transfer">{uiText("Bank Transfer")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>{uiText("Amount (AED)")}</Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={entry.amount}
                        onChange={(e) => updatePaymentEntry(index, "amount", e.target.value)}
                        placeholder={uiText("0.00")}
                      />
                    </div>
                  </div>
                </div>
              )))}

              <div className="bg-muted p-3 rounded-lg">
                <div className="flex justify-between items-center">
                  <span className="font-semibold">{uiText("Total Payment:")}</span>
                  <span className="text-lg font-bold">{uiText(getTotalPayment().toFixed(2))}{uiText(" AED")}</span>
                </div>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={loading || !formData.zone || !formData.subscription_plan || (formData.zone === 'pt' && !formData.coach_name)}
            >
              {uiText(loading ? "Renewing..." : "Renew Membership")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Service Dialog */}
      <Dialog open={addServiceDialogOpen} onOpenChange={setAddServiceDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{uiText("Add Service - ")}{addingServiceMember?.full_name}</DialogTitle>
          </DialogHeader>
          
          {/* Existing Services Display */}
          {addingServiceMember?.member_services && addingServiceMember.member_services.length > 0 && (
            <div className="bg-muted/50 p-4 rounded-lg space-y-2 border">
              <Label className="text-sm font-semibold">{uiText("Current Services")}</Label>
              <div className="flex flex-wrap gap-2">
                {addingServiceMember.member_services
                  .filter((s: any) => s.is_active)
                  .map((service: any) => {
                    const { status, color } = getServiceStatus(service.expiry_date);
                    return (
                      <div
                        key={service.id}
                        className={cn(
                          "flex items-center gap-2 px-3 py-2 rounded-md text-sm",
                          status === "expired" 
                            ? "bg-destructive/10 border border-destructive/30" 
                            : status === "expiring"
                            ? "bg-orange-500/10 border border-orange-500/30"
                            : "bg-accent/10 border border-accent/30"
                        )}
                      >
                        <Badge className={cn("text-xs", color)}>
                          {uiText(status === "active" ? "Active" : status === "expiring" ? "Expiring Soon" : "Expired")}
                        </Badge>
                        <span className="font-medium">{uiText(getZoneLabel(service.zone))}</span>
                        <span className="text-muted-foreground">{uiText("Expires: ")}{uiText(format(new Date(service.expiry_date), 'dd/MM/yyyy'))}
                        </span>
                        {service.coach_name && (
                          <span className="text-muted-foreground text-xs">{uiText("(Coach: ")}{service.coach_name}{uiText(")")}</span>
                        )}
                      </div>
                    );
                  })}
              </div>
              {uiText(addingServiceMember.member_services.filter((s: any) => !s.is_active || new Date(s.expiry_date) < new Date()).length > 0 && (
                <p className="text-xs text-muted-foreground mt-2">{uiText("+ ")}{uiText(addingServiceMember.member_services.filter((s: any) => !s.is_active || new Date(s.expiry_date) < new Date()).length)}{uiText(" expired service(s)")}</p>
              ))}
            </div>
          )}
          
          <form onSubmit={handleAddServiceSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="add_zone">{uiText("Zone *")}</Label>
                <Select
                  value={formData.zone}
                  onValueChange={(value) => setFormData({ ...formData, zone: value })}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder={uiText("Select zone")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="gym">{uiText("Gym")}</SelectItem>
                    <SelectItem value="ladies_gym">{uiText("Ladies Gym")}</SelectItem>
                    <SelectItem value="pt">{uiText("PT (Personal Training)")}</SelectItem>
                    <SelectItem value="crossfit">{uiText("CrossFit")}</SelectItem>
                    <SelectItem value="football_student">{uiText("Football Academy")}</SelectItem>
                    <SelectItem value="football_court">{uiText("Football Court")}</SelectItem>
                    <SelectItem value="swimming">{uiText("Swimming")}</SelectItem>
                    <SelectItem value="paddle_court">{uiText("Paddle Court")}</SelectItem>
                    <SelectItem value="other">{uiText("Other")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="add_subscription_plan">{uiText("Subscription Plan *")}</Label>
                <Select
                  value={formData.subscription_plan}
                  onValueChange={(value) => setFormData({ ...formData, subscription_plan: value })}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder={uiText("Select plan")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1_day">{uiText("1 Day")}</SelectItem>
                    <SelectItem value="1_month">{uiText("1 Month")}</SelectItem>
                    <SelectItem value="2_months">{uiText("2 Months")}</SelectItem>
                    <SelectItem value="3_months">{uiText("3 Months")}</SelectItem>
                    <SelectItem value="6_months">{uiText("6 Months")}</SelectItem>
                    <SelectItem value="1_year">{uiText("1 Year")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {formData.zone === 'pt' && (
              <div className="space-y-2">
                <Label htmlFor="add_coach_name">{uiText("Coach Name")}</Label>
                <Input
                  id="add_coach_name"
                  value={formData.coach_name}
                  onChange={(e) => setFormData({ ...formData, coach_name: e.target.value })}
                  placeholder={uiText("Enter coach name (optional)")}
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="add_payment_date">{uiText("Payment Date *")}</Label>
              <Input
                id="add_payment_date"
                type="date"
                value={formData.payment_date}
                onChange={(e) => setFormData({ ...formData, payment_date: e.target.value })}
                required
              />
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <Label>{uiText("Payment Details *")}</Label>
                <Button 
                  type="button" 
                  variant="outline" 
                  size="sm"
                  onClick={addPaymentEntry}
                >
                  <Plus className="h-4 w-4 mr-1" />{uiText("Add Payment Method")}</Button>
              </div>

              {uiText(paymentEntries.map((entry, index) => (
                <div key={index} className="relative p-4 border rounded-lg space-y-3">
                  {uiText(paymentEntries.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removePaymentEntry(index)}
                      className="absolute top-2 right-2"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  ))}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>{uiText("Payment Method")}</Label>
                      <Select
                        value={entry.payment_method}
                        onValueChange={(value) => updatePaymentEntry(index, "payment_method", value)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={uiText("Select method")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="cash">{uiText("💵 Cash")}</SelectItem>
                          <SelectItem value="card">{uiText("💳 Card")}</SelectItem>
                          <SelectItem value="online">{uiText("🌐 Online Transfer")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>{uiText("Amount (AED)")}</Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={entry.amount}
                        onChange={(e) => updatePaymentEntry(index, "amount", e.target.value)}
                        placeholder={uiText("0.00")}
                      />
                    </div>
                  </div>
                </div>
              )))}

              <div className="bg-muted p-3 rounded-lg">
                <div className="flex justify-between items-center">
                  <span className="font-semibold">{uiText("Total Payment:")}</span>
                  <span className="text-lg font-bold">{uiText(getTotalPayment().toFixed(2))}{uiText(" AED")}</span>
                </div>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={loading || !formData.zone || !formData.subscription_plan || (formData.zone === 'pt' && !formData.coach_name)}
            >
              {uiText(loading ? "Adding Service..." : "Add Service")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Member Card Dialog */}
      <Dialog open={viewCardDialogOpen} onOpenChange={setViewCardDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{uiText("Member Card")}</DialogTitle>
          </DialogHeader>
          {viewingMember && viewingMember.member_services && viewingMember.member_services.length > 0 && (
            <DigitalMemberCard
              memberId={viewingMember.member_id}
              memberUuid={viewingMember.id}
              memberName={viewingMember.full_name}
              phone={viewingMember.phone_number}
              zone={viewingMember.member_services.find((s: any) => s.is_active)?.zone || viewingMember.member_services[0].zone}
              expiryDate={viewingMember.member_services.find((s: any) => s.is_active)?.expiry_date || viewingMember.member_services[0].expiry_date}
              barcode={viewingMember.barcode}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Digital Member Card Dialog */}
      <Dialog open={cardDialogOpen} onOpenChange={(open) => {
        setCardDialogOpen(open);
        if (!open) {
          resetForm();
          setNewMemberData(null);
        }
      }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{uiText("Member Card Created Successfully!")}</DialogTitle>
          </DialogHeader>
          {newMemberData && newMemberData.activeService && (
            <DigitalMemberCard
              memberId={newMemberData.member_id}
              memberUuid={newMemberData.id}
              memberName={newMemberData.full_name}
              phone={newMemberData.phone_number}
              zone={newMemberData.activeService.zone}
              expiryDate={newMemberData.activeService.expiry_date}
              barcode={newMemberData.barcode}
              paymentAmount={newMemberData.totalPaid}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Members;