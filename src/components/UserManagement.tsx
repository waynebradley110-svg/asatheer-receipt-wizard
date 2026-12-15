import { useTranslation } from "@/i18n/LanguageProvider";
import { translate as uiText } from "@/i18n/translate";
import { getGenericError } from "@/lib/errorUtils";
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Trash2, Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface UserRole {
  id: string;
  user_id: string;
  role: string;
  created_at: string;
  email?: string;
}

export function UserManagement() {
  const { t: uiText } = useTranslation();
  const [users, setUsers] = useState<UserRole[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    role: "",
  });

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    const { data, error } = await supabase
      .from("user_roles")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      toast.error(uiText("Error fetching users"));
      return;
    }

    // Fetch email addresses for each user
    const usersWithEmails = await Promise.all(
      (data || []).map(async (userRole) => {
        const { data: authData } = await supabase.auth.admin.getUserById(userRole.user_id);
        return {
          ...userRole,
          email: authData?.user?.email || "Unknown",
        };
      })
    );

    setUsers(usersWithEmails);
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Create auth user
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          emailRedirectTo: `${window.location.origin}/`,
        },
      });

      if (authError) throw authError;

      if (!authData.user) throw new Error("Failed to create user");

      // Assign role
      const { error: roleError } = await supabase.from("user_roles").insert([
        {
          user_id: authData.user.id,
          role: formData.role as 'admin' | 'receptionist' | 'accounts',
        },
      ]);

      if (roleError) throw roleError;

      toast.success(uiText(`${formData.role} user created successfully!`));
      setDialogOpen(false);
      setFormData({ email: "", password: "", role: "" });
      fetchUsers();
    } catch (error: any) {
      toast.error(uiText(getGenericError(error, "Error creating user")));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!confirm("Are you sure you want to delete this user?")) return;

    try {
      const { error } = await supabase.from("user_roles").delete().eq("user_id", userId);

      if (error) throw error;

      toast.success(uiText("User deleted successfully"));
      fetchUsers();
    } catch (error: any) {
      toast.error(uiText(getGenericError(error, "Error deleting user")));
    }
  };

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case "admin":
        return "default";
      case "receptionist":
        return "secondary";
      case "accounts":
        return "outline";
      default:
        return "secondary";
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            <CardTitle>{uiText("User Management")}</CardTitle>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />{uiText("Add User")}</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{uiText("Add New User")}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleAddUser} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">{uiText("Email *")}</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">{uiText("Password *")}</Label>
                  <Input
                    id="password"
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    required
                    minLength={8}
                  />
                  <p className="text-xs text-muted-foreground">{uiText("Minimum 8 characters")}</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="role">{uiText("Role *")}</Label>
                  <Select
                    value={formData.role}
                    onValueChange={(value) => setFormData({ ...formData, role: value })}
                    required
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={uiText("Select role")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="receptionist">{uiText("Receptionist")}</SelectItem>
                      <SelectItem value="accounts">{uiText("Accounts")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {uiText(loading ? "Creating..." : "Create User")}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{uiText("Email")}</TableHead>
              <TableHead>{uiText("Role")}</TableHead>
              <TableHead>{uiText("Created")}</TableHead>
              <TableHead>{uiText("Actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-muted-foreground">{uiText("No users found")}</TableCell>
              </TableRow>
            ) : (
              users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>
                    <Badge variant={getRoleBadgeVariant(user.role)}>
                      {uiText(user.role)}
                    </Badge>
                  </TableCell>
                  <TableCell>{uiText(new Date(user.created_at).toLocaleDateString())}</TableCell>
                  <TableCell>
                    {uiText(user.role !== "admin" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteUser(user.user_id)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    ))}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
