import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface CaseDialogProps {
  caseId: string;
  onClick: () => Promise<void>;
  canUseCase: boolean;
  mode: "copy" | "delete";
  name: string;
}

const CaseDialog = ({ caseId, onClick, canUseCase, mode, name }: CaseDialogProps) => {
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    try {
      await onClick();
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          disabled={!canUseCase}
          data-testid={`${mode}-case-${caseId}`}
        >
          {mode === "copy" ? "Copy Case" : "Delete Case"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-100">
        <DialogHeader>
          <DialogTitle className={cn(mode === "delete" && "text-red-600")}>
            {mode === "copy" ? "Copy Case" : "Delete Case"}
          </DialogTitle>
          <DialogDescription className="text-gray-700">
            {mode === "copy" ? (
              <>This will make a copy of the <span className="font-bold">{name}</span> case.
                Any edits made to the copy will not affect the original case.</>
            ) : (
              <>This will delete the <span className="font-bold">{name}</span> case.
                It will not affect any copies of the case. This action cannot be undone.</>
            )}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogTrigger asChild>
            <Button
              variant="secondary"
              data-testid={`${mode}-cancel-${caseId}`}
            >
              Cancel
            </Button>
          </DialogTrigger>
          <Button
            variant={mode === "delete" ? "destructive" : "outline"}
            onClick={handleClick}
            disabled={loading}
            data-testid={`${mode}-confirm-${caseId}`}
            className={cn(mode === "delete" && "shadow-md hover:bg-red-700")}
          >
            {loading ?
              <Loader className="h-6 w-6 animate-spin" />
              : "Confirm"
            }
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog >
  )
}

export default CaseDialog;