"""CLI entry point for local adjudication.

Usage: python adjudicate.py <case_ref_id>
"""
import logging
import sys

from dotenv import load_dotenv

from services.adjudicator import adjudicate


def main() -> int:
    if len(sys.argv) != 2:
        print("Usage: python adjudicate.py <case_ref_id>", file=sys.stderr)
        return 1

    case_ref_id = sys.argv[1]
    load_dotenv()
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )

    print(f"Adjudicating case: {case_ref_id}\n")

    try:
        rec = adjudicate(case_ref_id)
    except Exception as e:
        logging.exception("Adjudication failed")
        print(f"\nERROR: {e}", file=sys.stderr)
        return 1

    print("\n=== AI Recommendation ===")
    print(f"Summary:           {rec.summary}")
    print(f"Recommendation:    {rec.recommendation}")
    print(f"Allocated amount:  {rec.allocated_amount}")
    print(f"Confidence:        {rec.confidence:.2f}")
    print(f"Escalate:          {'yes' if rec.escalate else 'no'}")
    if rec.escalate and rec.escalate_reason:
        print(f"Escalate reason:   {rec.escalate_reason}")
    print("\nRationale:")
    print(rec.reasoning)
    return 0


if __name__ == "__main__":
    sys.exit(main())
